// Pendentes substituídos pelo banco (ex.: parcela do consignado debitada aos poucos):
// o sync remove a versão antiga e as telas não somam o pendente como saída realizada.
import { describe, it, expect } from "vitest";
import { staleTransactionIds, txStatus, isPendingDebit } from "@/server/tx-pending";

const since = "2026-08-17";
const row = (id: string, date: string, status: string | null, ptid = `bancomcp:${id}`) =>
  ({ id, pluggy_transaction_id: ptid, date, status });

describe("txStatus", () => {
  it("normaliza o status do Open Finance", () => {
    expect(txStatus({ status: "pending" })).toBe("PENDING");
    expect(txStatus({ status: "POSTED" })).toBe("POSTED");
    expect(txStatus({})).toBeNull();
  });
});

describe("staleTransactionIds", () => {
  const returned = new Set(["bancomcp:a", "bancomcp:d"]);

  it("remove pendente/sem status que o banco não devolve mais (consignado de 1.519,03)", () => {
    const rows = [row("a", "2026-12-14", "PENDING"), row("b", "2026-12-04", null), row("c", "2026-11-26", "PENDING")];
    expect(staleTransactionIds(rows, returned, since, new Set())).toEqual(["b", "c"]);
  });

  it("nunca remove lançamento efetivado (POSTED)", () => {
    expect(staleTransactionIds([row("e", "2026-12-04", "POSTED")], returned, since, new Set())).toEqual([]);
  });

  it("não toca no que está fora da janela consultada nem no dia de corte", () => {
    const rows = [row("f", "2026-08-10", null), row("g", since, null)];
    expect(staleTransactionIds(rows, returned, since, new Set())).toEqual([]);
  });

  it("preserva lançamento usado numa baixa de dívida", () => {
    expect(staleTransactionIds([row("h", "2026-12-04", null)], returned, since, new Set(["h"]))).toEqual([]);
  });

  it("só considera lançamentos do Banco MCP", () => {
    expect(staleTransactionIds([row("i", "2026-12-04", null, "import:i")], returned, since, new Set())).toEqual([]);
  });
});

describe("isPendingDebit", () => {
  it("pendente de conta corrente não é saída realizada; no cartão a compra pendente conta", () => {
    expect(isPendingDebit({ status: "PENDING" }, "BANK")).toBe(true);
    expect(isPendingDebit({ status: "PENDING" }, "CREDIT")).toBe(false);
    expect(isPendingDebit({ status: "POSTED" }, "BANK")).toBe(false);
    expect(isPendingDebit({ status: null }, null)).toBe(false);
  });
});
