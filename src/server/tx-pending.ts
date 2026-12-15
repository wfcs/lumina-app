// Lançamentos pendentes do Open Finance. O banco publica a parcela agendada (ex.: consignado)
// como PENDING e, a cada desconto parcial, a substitui por outra com o saldo restante — às
// vezes com id novo. O sync só fazia upsert, então as versões antigas ficavam como saídas.

export type TxStatus = "PENDING" | "POSTED" | null;

export function txStatus(t: { status?: unknown }): TxStatus {
  const s = String(t.status ?? "").toUpperCase();
  return s === "PENDING" || s === "POSTED" ? s : null;
}

/** Pendente em conta corrente = ainda não debitado. No cartão a compra pendente já é gasto. */
export function isPendingDebit(t: { status?: string | null }, accountType: string | null | undefined): boolean {
  return t.status === "PENDING" && String(accountType ?? "").toUpperCase() !== "CREDIT";
}

interface StoredTx { id: string; pluggy_transaction_id: string | null; date: string; status: string | null }

/**
 * Lançamentos do Banco MCP que o banco deixou de devolver dentro da janela consultada.
 * Só remove pendentes ou sem status (legado); efetivados nunca. Data estritamente após o
 * corte (margem de fuso) e sem baixa de dívida ligada (o FK apagaria a baixa em cascata).
 */
export function staleTransactionIds(
  stored: StoredTx[], returned: Set<string>, since: string, protectedIds: Set<string>,
): string[] {
  return stored
    .filter((t) => (t.pluggy_transaction_id ?? "").startsWith("bancomcp:"))
    .filter((t) => !returned.has(t.pluggy_transaction_id!))
    .filter((t) => t.status !== "POSTED")
    .filter((t) => t.date > since)
    .filter((t) => !protectedIds.has(t.id))
    .map((t) => t.id);
}
