"use server";
import { createClient } from "@/lib/supabase/server";
import { buildRule, planRuleApplication, type RuleMethod, type StoredRule } from "@/lib/rules";
import { loadRuleTxs, writeRulePlan } from "@/server/rules-store";
import { autocategorize } from "@/server/autocategorize";

async function userClient() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user };
}

/** Grava a categoria escolhida à mão. category_source='user' protege contra regras (se a migração existir). */
export async function setTransactionCategory(transactionId: string, categoryId: string | null) {
  const { supabase, user } = await userClient();
  if (!user) return { error: "Não autenticado." };
  const upd = (extra: Record<string, unknown>) => supabase.from("transactions")
    .update({ category_id: categoryId, ...extra }).eq("id", transactionId).eq("user_id", user.id);
  let { error } = await upd({ category_source: categoryId ? "user" : null });
  if (error?.code === "PGRST204") ({ error } = await upd({})); // banco sem a migração 20261129120000
  if (error) return { error: error.message };
  return { ok: true };
}

/** Aceita a sugestão do banco em lote (mesma regra de escolha manual). */
export async function setManyCategories(pairs: { id: string; category_id: string }[]): Promise<{ error?: string; count: number }> {
  let count = 0;
  for (const p of pairs.slice(0, 500)) {
    const r = await setTransactionCategory(p.id, p.category_id);
    if (r.error) return { error: r.error, count };
    count++;
  }
  return { count };
}

export async function createCategoryFor(name: string, parentId: string | null) {
  const { supabase, user } = await userClient();
  if (!user) return { error: "Não autenticado." };
  const clean = name.trim().slice(0, 60);
  if (!clean) return { error: "Informe um nome." };
  const { data, error } = await supabase
    .from("user_categories")
    .insert({ user_id: user.id, name: clean, parent_id: parentId, is_default: false, emoji: parentId ? null : "📁" })
    .select("id")
    .single();
  if (error) return { error: error.code === "23505" ? "Já existe com esse nome." : error.message };
  return { ok: true, id: data.id as string };
}

const METHODS: RuleMethod[] = ["pix_out", "pix_in", "out", "any"];

/** Cria a regra e aplica nas transações passadas conforme as opções. */
export async function createRule(input: {
  method: RuleMethod; who: string; categoryId: string; applyPast: boolean; overwriteManual: boolean;
}) {
  const { supabase, user } = await userClient();
  if (!user) return { error: "Não autenticado." };
  if (!METHODS.includes(input.method) || !input.who.trim() || !input.categoryId) return { error: "Regra incompleta." };
  const { data: cat } = await supabase.from("user_categories").select("id").eq("id", input.categoryId).maybeSingle();
  if (!cat) return { error: "Categoria inválida." };

  const shape = buildRule(input);
  const { data: maxRow } = await supabase.from("rules").select("priority").order("priority", { ascending: false }).limit(1).maybeSingle();
  const priority = (maxRow?.priority ?? -1) + 1; // regra nova entra por último: as antigas continuam valendo
  const { data: rule, error } = await supabase.from("rules")
    .insert({ user_id: user.id, ...shape, priority, enabled: true }).select("id, name, priority, enabled, conditions, actions").single();
  if (error) return { error: error.message };

  let applied = 0;
  if (input.applyPast) {
    const txs = await loadRuleTxs();
    const plan = planRuleApplication([rule as StoredRule], txs, { onlyUncategorized: !input.overwriteManual, overwriteManual: input.overwriteManual });
    applied = await writeRulePlan(plan);
  }
  return { ok: true, applied };
}

export async function setRuleEnabled(id: string, enabled: boolean) {
  const { supabase, user } = await userClient();
  if (!user) return { error: "Não autenticado." };
  const { error } = await supabase.from("rules").update({ enabled }).eq("id", id).eq("user_id", user.id);
  if (!error && enabled) await autocategorize(); // regra religada vale para o que estiver sem categoria
  return error ? { error: error.message } : { ok: true };
}

export async function deleteRule(id: string) {
  const { supabase, user } = await userClient();
  if (!user) return { error: "Não autenticado." };
  const { error } = await supabase.from("rules").delete().eq("id", id).eq("user_id", user.id);
  return error ? { error: error.message } : { ok: true };
}
