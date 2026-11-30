import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { categoryPtBr } from "@/lib/categories-ptbr";
import { planRuleApplication, type RuleTx, type StoredRule } from "@/lib/rules";

// Atribui category_id às transações ainda SEM categoria: primeiro pelas regras do
// usuário, depois casando a categoria bruta do extrato com as categorias do usuário.
// NÃO sobrescreve as já definidas (só toca em category_id null): as manuais ficam preservadas.
//
// Roda quando chegam dados novos (sincronização, importação, cron) ou uma regra é religada —
// não na abertura das páginas, que ficava lenta lendo a base inteira a cada clique.

/** Versão com sessão do usuário (rotas e server actions). Cria as categorias padrão se faltarem. */
export async function autocategorize(): Promise<void> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.rpc("ensure_default_categories");
  await autocategorizeFor(supabase, user.id);
}

/**
 * Núcleo, sem depender de sessão: serve também ao cron (cliente service role, sem RLS),
 * por isso toda consulta filtra user_id explicitamente.
 */
export async function autocategorizeFor(db: SupabaseClient, userId: string): Promise<void> {
  const [rulesRes, catsRes, txs] = await Promise.all([
    db.from("rules").select("id, name, priority, enabled, conditions, actions").eq("user_id", userId).eq("enabled", true),
    db.from("user_categories").select("id, name, parent_id").eq("user_id", userId),
    loadUncategorized(db, userId),
  ]);
  if (txs.length === 0) return;

  // 1º as regras do usuário.
  const rules = (rulesRes.data ?? []) as StoredRule[];
  const plan = rules.length ? planRuleApplication(rules, txs) : [];
  await writePlan(db, userId, plan, "rule");
  const done = new Set(plan.map((p) => p.id));

  // 2º o que sobrou: casa a categoria bruta do banco com as categorias do usuário.
  const cats = (catsRes.data ?? []) as { id: string; name: string; parent_id: string | null }[];
  if (cats.length === 0) return;
  const subMap = new Map<string, string>();
  const anyMap = new Map<string, string>();
  for (const c of cats) {
    const k = c.name.trim().toLowerCase();
    if (c.parent_id && !subMap.has(k)) subMap.set(k, c.id);
    if (!anyMap.has(k)) anyMap.set(k, c.id);
  }
  const byRaw: { id: string; category_id: string }[] = [];
  for (const t of txs) {
    if (done.has(t.id) || !t.category) continue;
    const candidates = [categoryPtBr(t.category), t.category].map((x) => x.trim().toLowerCase());
    let targetId: string | undefined;
    for (const k of candidates) { targetId = subMap.get(k) ?? anyMap.get(k); if (targetId) break; }
    if (targetId) byRaw.push({ id: t.id, category_id: targetId });
  }
  await writePlan(db, userId, byRaw, null);
}

type UncatTx = RuleTx & { category: string | null };

/** Só as transações sem categoria: são as únicas que a autocategorização pode mudar. */
async function loadUncategorized(db: SupabaseClient, userId: string): Promise<UncatTx[]> {
  const out: UncatTx[] = [];
  let cols = "id, description, amount, category, category_id, category_source, counterparty_name";
  for (let from = 0; from < 20000; from += 1000) {
    const q = () => db.from("transactions").select(cols).eq("user_id", userId).is("category_id", null)
      .order("id").range(from, from + 999);
    let { data, error } = await q();
    if (error && cols.includes("category_source")) { cols = "id, description, amount, category, category_id"; ({ data, error } = await q()); }
    const rows = (data ?? []) as unknown as UncatTx[];
    out.push(...rows.map((r) => ({ ...r, category_source: r.category_source ?? null, counterparty_name: r.counterparty_name ?? null })));
    if (rows.length < 1000) break;
  }
  return out;
}

/** Uma atualização por categoria (em lotes de 200), nunca uma por transação. */
async function writePlan(db: SupabaseClient, userId: string, plan: { id: string; category_id: string }[], source: "rule" | null) {
  const byCat = new Map<string, string[]>();
  for (const p of plan) byCat.set(p.category_id, [...(byCat.get(p.category_id) ?? []), p.id]);
  await Promise.all(Array.from(byCat).flatMap(([category_id, ids]) => {
    const chunks: string[][] = [];
    for (let i = 0; i < ids.length; i += 200) chunks.push(ids.slice(i, i + 200));
    return chunks.map(async (chunk) => {
      const upd = (extra: Record<string, unknown>) => db.from("transactions")
        .update({ category_id, ...extra }).in("id", chunk).eq("user_id", userId).is("category_id", null);
      if (source) {
        const { error } = await upd({ category_source: source });
        if (error?.code === "PGRST204") await upd({}); // banco sem a coluna category_source
      } else await upd({});
    });
  }));
}
