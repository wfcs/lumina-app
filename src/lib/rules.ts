// Regras de categorização (RN-13): "Sempre que <método> for para <pessoa> → <categoria>".
// Funções puras: usadas na tela (prévia), no servidor (criar/aplicar) e nos testes.

export interface RuleTx {
  id: string;
  description: string | null;
  amount: number;
  category_id: string | null;
  /** 'user' = escolhida à mão; 'rule' = por regra; null/'auto' = automática */
  category_source: string | null;
  counterparty_name: string | null;
}

/** Como a regra reconhece o tipo de lançamento. */
export type RuleMethod = "pix_out" | "pix_in" | "out" | "any";
export const RULE_METHODS: { value: RuleMethod; label: string }[] = [
  { value: "pix_out", label: "um Pix enviado" },
  { value: "pix_in", label: "um Pix recebido" },
  { value: "out", label: "qualquer saída" },
  { value: "any", label: "qualquer transação" },
];

export interface RuleCondition { field: "method" | "counterparty"; op: "equals"; value: string }
export interface RuleShape {
  name: string;
  conditions: RuleCondition[];
  actions: { category_id: string };
}
export interface StoredRule extends RuleShape { id: string; priority: number; enabled: boolean }

/** Sem acento, minúsculo, espaços simples: "  João  SILVA" → "joao silva". */
export function normalize(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

const PREFIX = /^(pix\s+(transf(erencia)?|enviado|recebido|qrs?|qr\s*code)?\s*|ted\s+|doc\s+|compra\s+no\s+(debito|credito|débito|crédito)\s*[-|]?\s*|pagamento\s+de\s+boleto\s*-?\s*|pagamento\s*-\s*|pag\s+boleto\s+)/i;
// "Transferência enviada pelo Pix NOME" / "Transferência Recebida|Pix NOME" (sem traço, formato real do extrato)
const PIX_TEXT = /^transfer[eê]ncia\s+(enviada|recebida)\s*(pelo\s+pix|\|\s*pix)\s*-?\s*/i;

/** Pessoa ou estabelecimento da transação: recebedor gravado pelo sync, senão extraído da descrição. */
export function counterpartyOf(t: Pick<RuleTx, "description" | "counterparty_name">): string {
  if (t.counterparty_name?.trim()) return t.counterparty_name.trim();
  const d = (t.description ?? "").trim();
  // Nubank: "Transferência enviada pelo Pix - NOME - •••.123.456-•• - BANCO"
  const nu = d.match(/pelo pix\s*-\s*(.+?)\s+-\s/i);
  if (nu) return nu[1].trim();
  return d.replace(PIX_TEXT, "").replace(PREFIX, "")
    .replace(/\d{1,2}\/\d{1,2}(\/\d{2,4})?$/, "")   // data colada no fim (Itaú)
    .replace(/[\s\d#*\-/.]+$/, (m) => (/\d/.test(m) ? "" : m)) // números finais (códigos), sem comer ".com"
    .trim() || d;
}

const isPix = (t: RuleTx) => /\bpix\b/i.test(t.description ?? "");

function methodMatches(method: string, t: RuleTx): boolean {
  switch (method) {
    case "pix_out": return isPix(t) && t.amount < 0;
    case "pix_in": return isPix(t) && t.amount > 0;
    case "out": return t.amount < 0;
    default: return true;
  }
}

export function buildRule(p: { method: RuleMethod; who: string; categoryId: string }): RuleShape {
  const label = RULE_METHODS.find((m) => m.value === p.method)?.label ?? "transação";
  return {
    name: `${label.replace(/^(um|uma) /, "")} · ${p.who.trim()}`.slice(0, 120),
    conditions: [
      { field: "method", op: "equals", value: p.method },
      { field: "counterparty", op: "equals", value: normalize(p.who) },
    ],
    actions: { category_id: p.categoryId },
  };
}

export function matches(rule: Pick<RuleShape, "conditions">, t: RuleTx): boolean {
  if (!rule.conditions.length) return false;
  return rule.conditions.every((c) => {
    if (c.field === "method") return methodMatches(c.value, t);
    if (c.field === "counterparty") return normalize(counterpartyOf(t)) === c.value;
    return false; // condição desconhecida nunca casa (segurança)
  });
}

/**
 * Quais transações mudam de categoria. Regras ativas em ordem de prioridade (menor primeiro);
 * a primeira que casa vence. Por padrão só mexe nas sem categoria e nunca nas escolhidas à mão.
 */
export function planRuleApplication(
  rules: StoredRule[], txs: RuleTx[],
  opts: { onlyUncategorized?: boolean; overwriteManual?: boolean } = {},
): { id: string; category_id: string }[] {
  const { onlyUncategorized = true, overwriteManual = false } = opts;
  const active = rules.filter((r) => r.enabled).sort((a, b) => a.priority - b.priority);
  const out: { id: string; category_id: string }[] = [];
  for (const t of txs) {
    if (t.category_source === "user" && !overwriteManual) continue;
    if (onlyUncategorized && t.category_id && t.category_source !== "user") continue;
    const rule = active.find((r) => matches(r, t));
    if (!rule || rule.actions.category_id === t.category_id) continue;
    out.push({ id: t.id, category_id: rule.actions.category_id });
  }
  return out;
}

/** Resumo para o painel "Criar regra?": quantas casam e quantas mudariam. */
export function previewRule(rule: RuleShape, txs: RuleTx[]) {
  const hit = txs.filter((t) => matches(rule, t));
  return {
    total: hit.length,
    sum: hit.reduce((s, t) => s + t.amount, 0),
    uncategorized: hit.filter((t) => !t.category_id).length,
    manual: hit.filter((t) => t.category_source === "user" && t.category_id !== rule.actions.category_id).length,
  };
}
