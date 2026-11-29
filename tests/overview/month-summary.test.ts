import { describe, it, expect } from "vitest";
import { monthSummary, isCardPayment, monthsAvailable, financialDate, financialTransactions, postedTransactions, recentMonths, transactionTotals } from "@/lib/month-summary";

const types = new Map([["bank", "BANK"], ["card", "CREDIT"]]);
const tx = (account_id: string, date: string, amount: number, description: string) => ({ account_id, date, amount, description });

describe("V-01 resumo do mês sem contar pagamento de fatura", () => {
  const list = [
    tx("bank", "2026-11-05", 5000, "Salário"),
    tx("bank", "2026-11-10", -300, "Pix mercado"),
    tx("card", "2026-11-12", -200, "Compra loja"),
    tx("bank", "2026-11-16", -1138.35, "Pagamento de fatura"),
    tx("card", "2026-11-16", 1138.35, "Pagamento recebido"),
    tx("bank", "2026-11-18", -283.5, "Pagamento de fatura Fatura Paga Itau Mul"),
    tx("card", "2026-11-18", 283.5, "PAGAMENTO COM SALDO"),
    tx("bank", "2026-10-30", -50, "Outubro"),
    tx("card", "2027-01-10", -99, "Parcela futura 3/10"),
  ];
  it("soma entradas e saídas do mês, sem os pagamentos de fatura", () => {
    const r = monthSummary(list, types, "2026-11");
    expect(r.income).toBeCloseTo(5000, 2);
    expect(r.expense).toBeCloseTo(500, 2);
    expect(r.net).toBeCloseTo(4500, 2);
    expect(r.internal).toBeCloseTo(1421.85, 2);
  });
  it("reconhece pagamento de fatura pelos dois lados", () => {
    expect(isCardPayment(tx("bank", "", -10, "Pagamento de fatura"), "BANK")).toBe(true);
    expect(isCardPayment(tx("card", "", 10, "Pagamento recebido"), "CREDIT")).toBe(true);
    expect(isCardPayment(tx("bank", "", -10, "FATURA PAGA ITAU MULTIPL"), "BANK")).toBe(true);
    expect(isCardPayment(tx("bank", "", 10, "Pagamento recebido"), "BANK")).toBe(false);
    expect(isCardPayment(tx("card", "", -10, "Compra"), "CREDIT")).toBe(false);
  });
  it("lista meses do mais recente ao mais antigo, até o mês atual", () => {
    expect(monthsAvailable(list, "2026-11")).toEqual(["2026-11", "2026-10"]);
  });
});

describe("recorte financeiro compartilhado", () => {
  it("concilia o mês por centavos e exclui pagamentos, datas futuras e contas desconectadas", () => {
    const today = "2026-11-20";
    const entries = [
      tx("bank", "2026-11-17", 50.10, "Crédito"),
      tx("card", "2026-11-18", -35.19, "Mercado"),
      tx("bank", "2026-11-18", -0.02, "Tarifa"),
      tx("bank", "2026-11-19", -35.19, "Pagamento de fatura"),
      tx("card", "2026-11-19", 35.19, "Pagamento recebido"),
      tx("card", "2026-11-21", -100, "Parcela futura"),
      tx("old", "2026-11-18", 100, "Conta desconectada"),
    ];
    const eligible = financialTransactions(entries, types, today);
    const overview = monthSummary(postedTransactions(entries, types, today), types, "2026-11");
    expect(transactionTotals(eligible)).toEqual({ income: 50.10, expense: 35.21, net: 14.89 });
    expect(overview).toMatchObject({ ...transactionTotals(eligible), internal: 35.19, count: 3 });
  });

  it("usa o dia de São Paulo e meses de calendário sem lacunas", () => {
    expect(financialDate(new Date("2027-01-01T02:59:59Z"))).toBe("2026-12-31");
    expect(recentMonths("2027-02-28", 6)).toEqual(["2026-09", "2026-10", "2026-11", "2026-12", "2027-01", "2027-02"]);
  });
});
