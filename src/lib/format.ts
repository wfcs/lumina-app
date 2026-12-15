export function brl(value: number, opts?: { sign?: boolean }) {
  const formatted = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Math.abs(value));
  if (opts?.sign) return (value < 0 ? "-" : "+") + " " + formatted;
  return (value < 0 ? "-" : "") + formatted;
}

/** Como o usuário quer ver valores: completo (R$ 41.921,97), "mil/mi" (R$ 41,9 mil) ou "K/M" (R$ 41,9K). */
export type AmountFormat = "full" | "mil" | "k";
export const AMOUNT_FORMATS: AmountFormat[] = ["full", "mil", "k"];

function compactNumber(abs: number, fmt: "mil" | "k"): string {
  const digits = (d: number) => (d >= 100 ? 0 : d >= 10 ? 1 : 2);
  const round = (d: number) => Math.round(d * 10 ** digits(d)) / 10 ** digits(d);
  let d = abs / 1e3, big = false;
  if (abs >= 1e6 || round(d) >= 1000) { d = abs / 1e6; big = true; }
  const n = round(d).toLocaleString("pt-BR", { maximumFractionDigits: digits(d) });
  const unit = fmt === "k" ? (big ? "M" : "K") : big ? " mi" : " mil";
  return `R$ ${n}${unit}`;
}

/** Valor em reais no formato escolhido. Abaixo de R$ 1.000 é sempre completo. */
export function money(value: number, fmt: AmountFormat = "full", opts?: { sign?: boolean }): string {
  const abs = Math.abs(value);
  if (fmt === "full" || abs < 1000) return brl(value, opts);
  const body = compactNumber(abs, fmt);
  if (opts?.sign) return (value < 0 ? "- " : "+ ") + body;
  return (value < 0 ? "-" : "") + body;
}

export function pct(value: number, digits = 1) {
  const s = value > 0 ? "+" : "";
  return `${s}${value.toFixed(digits)}%`;
}

// "2026-12-15" é data de calendário. new Date() a lê como meia-noite UTC, que em Brasília
// ainda é 14/12 21h — a tela mostrava o dia anterior. Fixa meio-dia local do dia informado.
function calendarDate(iso: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12) : new Date(iso);
}

export function shortDate(iso: string) {
  return calendarDate(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

export function monthLabel(iso: string) {
  return calendarDate(iso).toLocaleDateString("pt-BR", { month: "short", year: "numeric" });
}
