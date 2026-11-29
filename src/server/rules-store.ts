// Leitura/gravação em massa para regras. NÃO é "use server": não fica exposto ao navegador.
import { createClient } from "@/lib/supabase/server";
import type { RuleTx } from "@/lib/rules";

export async function loadRuleTxs(): Promise<RuleTx[]> {
  const supabase = createClient();
  const out: RuleTx[] = [];
  let cols = "id, description, amount, category_id, category_source, counterparty_name";
  for (let from = 0; from < 20000; from += 1000) {
    const q = () => supabase.from("transactions").select(cols).order("id").range(from, from + 999);
    let { data, error } = await q();
    if (error && cols.includes("category_source")) { cols = "id, description, amount, category_id"; ({ data, error } = await q()); }
    const rows = (data ?? []) as unknown as RuleTx[];
    out.push(...rows.map((r) => ({ ...r, category_source: r.category_source ?? null, counterparty_name: r.counterparty_name ?? null })));
    if (rows.length < 1000) break;
  }
  return out;
}

export async function writeRulePlan(plan: { id: string; category_id: string }[]): Promise<number> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || plan.length === 0) return 0;
  // Agrupa por categoria: uma atualização por categoria, não uma por transação.
  const byCat = new Map<string, string[]>();
  for (const p of plan) byCat.set(p.category_id, [...(byCat.get(p.category_id) ?? []), p.id]);
  let n = 0;
  for (const [category_id, ids] of Array.from(byCat)) {
    for (let i = 0; i < ids.length; i += 200) {
      const chunk = ids.slice(i, i + 200);
      const upd = (extra: Record<string, unknown>) => supabase.from("transactions")
        .update({ category_id, ...extra }).in("id", chunk).eq("user_id", user.id);
      let { error } = await upd({ category_source: "rule" });
      if (error?.code === "PGRST204") ({ error } = await upd({}));
      if (!error) n += chunk.length;
    }
  }
  return n;
}
