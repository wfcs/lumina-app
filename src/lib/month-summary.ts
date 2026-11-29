// Resumo de um mês (puro, sem I/O): entradas, saídas e saldo.
// Pagamento de fatura move dinheiro entre as suas próprias contas (sai da conta, entra no cartão):
// não é receita nem despesa, então fica fora dos dois lados e aparece à parte em `internal`.
type Tx = { account_id: string; date: string; amount: number; description: string | null };

export function isCardPayment(t: Tx, accountType: string | null | undefined): boolean {
  const d = (t.description ?? "").trim().toLowerCase();
  const credit = (accountType ?? "").toUpperCase() === "CREDIT";
  if (credit) return t.amount > 0 && /^(pagamento recebido|pagamento com saldo)/.test(d);
  return t.amount < 0 && /^(pagamento de fatura|fatura paga)/.test(d); // "FATURA PAGA ITAU..." vem do Visor
}

export function monthSummary(txs: Tx[], typeByAccount: Map<string, string | null>, month: string) {
  const entries: Tx[] = [];
  let internal = 0;
  for (const t of txs) {
    if (!t.date.startsWith(month)) continue;
    if (isCardPayment(t, typeByAccount.get(t.account_id))) {
      if (t.amount > 0) internal += Math.round(t.amount * 100);
    } else entries.push(t);
  }
  return { month, ...transactionTotals(entries), internal: internal / 100, count: entries.length };
}

/** Meses com movimento até `current` (parcelas futuras ficam de fora), do mais recente ao mais antigo. */
export function monthsAvailable(txs: { date: string }[], current: string): string[] {
  return Array.from(new Set(txs.map((t) => t.date.slice(0, 7)))).filter((m) => m <= current).sort().reverse();
}

const saoPauloDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
});

export function financialDate(now = new Date()): string {
  const parts = saoPauloDate.formatToParts(now);
  return ["year", "month", "day"].map((key) => parts.find((part) => part.type === key)?.value).join("-");
}

export function recentMonths(today: string, count: number): string[] {
  const first = new Date(today.slice(0, 7) + "-01T00:00:00Z");
  first.setUTCMonth(first.getUTCMonth() - count + 1);
  return Array.from({ length: count }, (_, i) => {
    const month = new Date(first);
    month.setUTCMonth(first.getUTCMonth() + i);
    return month.toISOString().slice(0, 7);
  });
}

export function postedTransactions<T extends Tx>(txs: T[], typeByAccount: Map<string, string | null>, through: string): T[] {
  return txs.filter((t) => typeByAccount.has(t.account_id) && t.date <= through);
}

export function financialTransactions<T extends Tx>(txs: T[], typeByAccount: Map<string, string | null>, through: string): T[] {
  return postedTransactions(txs, typeByAccount, through).filter((t) => !isCardPayment(t, typeByAccount.get(t.account_id)));
}

export function transactionTotals(txs: { amount: number }[]) {
  let income = 0;
  let expense = 0;
  for (const { amount } of txs) {
    if (amount > 0) income += Math.round(amount * 100);
    else expense += Math.round(Math.abs(amount) * 100);
  }
  return { income: income / 100, expense: expense / 100, net: (income - expense) / 100 };
}
