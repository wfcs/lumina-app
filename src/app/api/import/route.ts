import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { decodeStatement, parseStatement, StatementFormatError } from "@/server/statement-parser";
import { normalizeStatementLabel, statementEntries, statementKey } from "@/server/statement-entries";

const MAX_FILE_BYTES = 3 * 1024 * 1024;

export async function POST(request: Request) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Não foi possível ler o arquivo." }, { status: 400 });
  }
  const file = form.get("file");
  if (!file || typeof file === "string") return NextResponse.json({ error: "Arquivo não enviado." }, { status: 400 });
  if (!/\.(ofx|csv)$/i.test(file.name)) return NextResponse.json({ error: "Envie um arquivo OFX ou CSV." }, { status: 400 });
  if (file.size > MAX_FILE_BYTES) return NextResponse.json({ error: "O limite é de 3 MB por extrato. Divida o arquivo em períodos menores." }, { status: 413 });

  const name = form.get("accountName");
  const accountLabel = typeof name === "string" ? name.trim().replace(/\s+/g, " ") : "";
  if (accountLabel.length > 80) return NextResponse.json({ error: "O nome da conta deve ter até 80 caracteres." }, { status: 400 });

  try {
    const parsed = parseStatement(file.name, decodeStatement(await file.arrayBuffer()));
    if (parsed.transactions.length === 0) {
      return NextResponse.json({ error: "Nenhuma transação válida no arquivo. Confira as datas, os valores e o formato do extrato.", rejected: parsed.rejected }, { status: 422 });
    }
    if ((!parsed.accountKey && /\.ofx$/i.test(file.name)) || (parsed.accountKey?.length ?? 0) > 300) {
      return NextResponse.json({ error: "O arquivo OFX precisa identificar uma conta válida." }, { status: 422 });
    }
    if (!/^[A-Z]{3}$/.test(parsed.currency)) {
      return NextResponse.json({ error: "O extrato informa uma moeda inválida." }, { status: 422 });
    }
    const accountKey = parsed.accountKey ?? (accountLabel ? "csv:" + statementKey([normalizeStatementLabel(accountLabel)]) : "csv");
    const account = parsed.accountName ?? (accountLabel || "Importação CSV");
    const entries = statementEntries(parsed.transactions);
    const lastTransactionDate = entries.reduce((last, entry) => entry.posted_on > last ? entry.posted_on : last, entries[0].posted_on);
    const { data, error } = await supabase.rpc("append_statement", {
      p_account_key: accountKey,
      p_account_name: account.slice(0, 100),
      p_account_type: parsed.accountType,
      p_currency: parsed.currency,
      p_balance: parsed.balance,
      p_balance_date: parsed.balance === null ? null : parsed.balanceDate ?? lastTransactionDate,
      p_entries: entries,
    });
    if (error) {
      console.error("[import] Falha ao gravar extrato:", error.code);
      const message = error.code === "22023"
        ? "Não foi possível usar esta conta. Confira a moeda e a identificação no extrato."
        : "Não foi possível salvar o extrato. Tente novamente.";
      return NextResponse.json({ error: message }, { status: error.code === "22023" ? 422 : 500 });
    }

    return NextResponse.json({
      ok: true,
      account,
      transactions: data,
      duplicates: entries.length - data,
      rejected: parsed.rejected,
      balanceReported: parsed.balance !== null,
    });
  } catch (error) {
    if (error instanceof StatementFormatError) return NextResponse.json({ error: error.message }, { status: 422 });
    return NextResponse.json({ error: "Não foi possível ler o extrato." }, { status: 400 });
  }
}
