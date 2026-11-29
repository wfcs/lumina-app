// Cálculos do Fluxo de Caixa (funções puras). Fórmulas documentadas em
// docs/mapa_execucao_transacoes_fluxo.md §3 (memória de cálculo).
import { counterpartyOf, normalize } from "./rules";

export interface CfTx {
  id: string; date: string; amount: number; description: string | null;
  category_id: string | null; counterparty_name?: string | null;
}

const outs = (txs: CfTx[]) => txs.filter((t) => t.amount < 0);
const abs = (t: CfTx) => Math.abs(t.amount);

/** Dias corridos do período: do 1º dia do primeiro mês até o fim do último mês, ou até hoje se for o mês atual. */
export function periodDays(months: string[], today: string): number {
  if (!months.length) return 0;
  const start = new Date(`${months[0]}-01T12:00:00Z`);
  const last = months[months.length - 1];
  const endOfLast = new Date(Date.UTC(+last.slice(0, 4), +last.slice(5, 7), 0, 12));
  const end = today.slice(0, 7) === last ? new Date(`${today}T12:00:00Z`) : endOfLast;
  return Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
}

export function kpis(txs: CfTx[], months: string[], today: string) {
  const income = txs.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const expense = outs(txs).reduce((s, t) => s + abs(t), 0);
  const net = income - expense;
  const days = periodDays(months, today);
  return {
    income, expense, net,
    savingsRate: income > 0 ? net / income : null,   // resultado ÷ entradas
    perDay: days > 0 ? expense / days : 0,            // saídas ÷ dias corridos
    days,
  };
}

export interface Ranked { key: string; label: string; value: number; count: number; share: number }

function rank(groups: Map<string, { label: string; value: number; count: number }>, total: number, n: number): Ranked[] {
  return Array.from(groups, ([key, g]) => ({ key, ...g, share: total > 0 ? g.value / total : 0 }))
    .sort((a, b) => b.value - a.value).slice(0, n);
}

/** Top categorias de gasto. Sem categoria (category_id nulo) vira uma linha própria. */
export function topCategories(txs: CfTx[], labelOf: (t: CfTx) => string, n = 10): Ranked[] {
  const g = new Map<string, { label: string; value: number; count: number }>();
  const o = outs(txs);
  for (const t of o) {
    const label = t.category_id ? labelOf(t) : "Sem categoria";
    const cur = g.get(label) ?? { label, value: 0, count: 0 };
    cur.value += abs(t); cur.count++; g.set(label, cur);
  }
  return rank(g, o.reduce((s, t) => s + abs(t), 0), n);
}

/** Top pessoas/estabelecimentos: agrupa pelo nome normalizado; exibe a grafia mais frequente. */
export function topCounterparties(txs: CfTx[], n = 10): Ranked[] {
  const g = new Map<string, { label: string; value: number; count: number; spell: Map<string, number> }>();
  const o = outs(txs);
  for (const t of o) {
    const name = counterpartyOf({ description: t.description, counterparty_name: t.counterparty_name ?? null });
    const key = normalize(name);
    if (!key) continue;
    const cur = g.get(key) ?? { label: name, value: 0, count: 0, spell: new Map() };
    cur.value += abs(t); cur.count++;
    cur.spell.set(name, (cur.spell.get(name) ?? 0) + 1);
    g.set(key, cur);
  }
  const flat = new Map(Array.from(g, ([k, v]) => [k, {
    label: Array.from(v.spell).sort((a, b) => b[1] - a[1])[0][0], value: v.value, count: v.count,
  }]));
  return rank(flat, o.reduce((s, t) => s + abs(t), 0), n);
}

export function topTransactions(txs: CfTx[], n = 10): CfTx[] {
  return outs(txs).sort((a, b) => a.amount - b.amount).slice(0, n);
}

const weekday = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).getUTCDay(); // 0 = domingo

/** Fração das saídas em sábado + domingo (data do lançamento). */
export function weekendShare(txs: CfTx[]): number {
  const o = outs(txs);
  const total = o.reduce((s, t) => s + abs(t), 0);
  if (!total) return 0;
  return o.filter((t) => [0, 6].includes(weekday(t.date))).reduce((s, t) => s + abs(t), 0) / total;
}

/**
 * Categoria que mais subiu: gasto do mês atual projetado para o mês inteiro
 * (gasto ÷ dias decorridos × dias do mês) ÷ média dos 3 meses anteriores − 1.
 * Só considera categorias com média ≥ R$ 100.
 */
export function biggestJump(txs: CfTx[], labelOf: (t: CfTx) => string, today: string) {
  const cur = today.slice(0, 7);
  const y = +cur.slice(0, 4), m = +cur.slice(5, 7);
  const prev = [1, 2, 3].map((k) => { const d = new Date(Date.UTC(y, m - 1 - k, 1)); return d.toISOString().slice(0, 7); });
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const elapsed = +today.slice(8, 10);
  const by = new Map<string, Map<string, number>>();
  for (const t of outs(txs)) {
    if (!t.category_id) continue;
    const ym = t.date.slice(0, 7);
    if (ym !== cur && !prev.includes(ym)) continue;
    const label = labelOf(t);
    const mm = by.get(label) ?? new Map<string, number>();
    mm.set(ym, (mm.get(ym) ?? 0) + abs(t)); by.set(label, mm);
  }
  let best: { label: string; change: number; projected: number; avg: number } | null = null;
  for (const [label, mm] of Array.from(by)) {
    const avg = prev.reduce((s, p) => s + (mm.get(p) ?? 0), 0) / 3;
    if (avg < 100) continue;
    const projected = ((mm.get(cur) ?? 0) / Math.max(1, elapsed)) * daysInMonth;
    const change = projected / avg - 1;
    if (change > 0 && (!best || change > best.change)) best = { label, change, projected, avg };
  }
  return best;
}

/**
 * Gastos recorrentes: mesmo recebedor, valor dentro de ±5% da mediana, em ≥ 3 meses seguidos
 * terminando no mês atual ou no anterior. Valor mensal = mediana.
 */
export function recurring(txs: CfTx[], today: string) {
  const cur = today.slice(0, 7);
  const prevMonth = (ym: string) => { const d = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 2, 1)); return d.toISOString().slice(0, 7); };
  const by = new Map<string, { label: string; byMonth: Map<string, number> }>();
  for (const t of outs(txs)) {
    const label = counterpartyOf({ description: t.description, counterparty_name: t.counterparty_name ?? null });
    const key = normalize(label);
    const g = by.get(key) ?? { label, byMonth: new Map() };
    const ym = t.date.slice(0, 7);
    g.byMonth.set(ym, Math.max(g.byMonth.get(ym) ?? 0, abs(t))); // maior lançamento do mês para esse recebedor
    by.set(key, g);
  }
  const items: { label: string; monthly: number }[] = [];
  for (const { label, byMonth } of Array.from(by.values())) {
    let ym = byMonth.has(cur) ? cur : prevMonth(cur);
    const vals: number[] = [];
    while (byMonth.has(ym)) { vals.push(byMonth.get(ym)!); ym = prevMonth(ym); }
    if (vals.length < 3) continue;
    const med = [...vals].sort((a, b) => a - b)[Math.floor(vals.length / 2)];
    if (vals.slice(0, 3).every((v) => Math.abs(v - med) <= med * 0.05)) items.push({ label, monthly: med });
  }
  items.sort((a, b) => b.monthly - a.monthly);
  return { count: items.length, monthly: items.reduce((s, i) => s + i.monthly, 0), items };
}

/** Saídas por dia da semana (0 = segunda … 6 = domingo) × semana do mês (0 = dias 1–7 … 4 = 29–31). */
export function heatmap(txs: CfTx[]): number[][] {
  const grid = Array.from({ length: 5 }, () => Array(7).fill(0) as number[]);
  for (const t of outs(txs)) {
    const w = Math.min(4, Math.floor((+t.date.slice(8, 10) - 1) / 7));
    const d = (weekday(t.date) + 6) % 7;
    grid[w][d] += abs(t);
  }
  return grid;
}
