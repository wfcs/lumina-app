import { describe, it, expect } from "vitest";
import { makeIsInternal, countable } from "@/lib/internal-transfer";
import { kpis } from "@/lib/cashflow-stats";

const cats = [
  { id: "p-transf", name: "Transferências", parent_id: null },
  { id: "entre", name: "Entre contas", parent_id: "p-transf" },
  { id: "pix", name: "Pix", parent_id: "p-transf" },
  { id: "mercado", name: "Mercado", parent_id: null },
];
const tx = (p: Partial<{ id: string; amount: number; category: string | null; category_id: string | null; description: string; date: string }>) => ({
  id: "t", amount: -100, category: null, category_id: null, description: "", date: "2026-11-10", account_id: "a", ...p,
});

describe("Transferência entre contas próprias não conta como entrada nem saída", () => {
  const isInternal = makeIsInternal(cats);

  it("categoria do usuário 'Entre contas' é interna", () => {
    expect(isInternal(tx({ category_id: "entre" }))).toBe(true);
  });
  it("sem categoria do usuário, a marcação do banco 'mesma pessoa' é interna", () => {
    expect(isInternal(tx({ category: "Same person transfer" }))).toBe(true);
    expect(isInternal(tx({ category: "Transferência mesma pessoa" }))).toBe(true);
  });
  it("a escolha do usuário vence a marcação do banco", () => {
    expect(isInternal(tx({ category: "Same person transfer", category_id: "mercado" }))).toBe(false);
  });
  it("Pix para terceiros e categoria-mãe Transferências continuam contando", () => {
    expect(isInternal(tx({ category_id: "pix" }))).toBe(false);
    expect(isInternal(tx({ category_id: "p-transf" }))).toBe(false);
    expect(isInternal(tx({ category: "Transfer - PIX" }))).toBe(false);
  });
  it("os totais deixam de inflar: só entram salário e mercado", () => {
    const list = [
      tx({ id: "1", amount: 5000, category: "Salary" }),
      tx({ id: "2", amount: -300, category_id: "mercado" }),
      tx({ id: "3", amount: -2000, category_id: "entre" }),
      tx({ id: "4", amount: 2000, category: "Same person transfer" }),
    ];
    const k = kpis(countable(list, isInternal), ["2026-11"], "2026-11-30");
    expect(k.income).toBe(5000);
    expect(k.expense).toBe(300);
    expect(k.net).toBe(4700);
  });
});

describe("Pagamento de fatura de cartão conectado também é entre contas", () => {
  const isInternal = makeIsInternal(cats);

  it("débito na conta: 'Pagamento de fatura' / 'FATURA PAGA ITAU' não é despesa (as compras já contam)", () => {
    expect(isInternal(tx({ amount: -397.37, description: "Pagamento de fatura", category: "Transfers" }))).toBe(true);
    expect(isInternal(tx({ amount: -251.8, description: "Pagamento de fatura FATURA PAGA ITAU MULTIPLO" }))).toBe(true);
    expect(isInternal(tx({ amount: -120, description: "FATURA PAGA ITAU MULTIPLO", category_id: "mercado" }))).toBe(true);
  });
  it("crédito no cartão: 'Pagamento recebido' não é renda, mesmo categorizado como Renda", () => {
    expect(isInternal(tx({ amount: 397.37, description: "Pagamento recebido", category: "Credit card payment", category_id: "mercado" }))).toBe(true);
    expect(isInternal(tx({ amount: 436.18, description: "Pagamento recebido", category: "Pagamento de cartão de crédito" }))).toBe(true);
  });
  it("boleto de cartão/financeira não conectado continua despesa", () => {
    expect(isInternal(tx({ amount: -543.38, description: "Pagamento de boleto CARTOES CAIXA RENEGO", category: "Pagamento de cartão de crédito" }))).toBe(false);
    expect(isInternal(tx({ amount: -1251.62, description: "Pagamento de boleto BANCO C6 S.A.", category: "Credit card payment" }))).toBe(false);
    expect(isInternal(tx({ amount: -205.74, description: "Transferência enviada pelo Pix|PAGALEVE", category: "Credit card payment" }))).toBe(false);
  });
  it("'Pix recebido' comum segue sendo entrada", () => {
    expect(isInternal(tx({ amount: 300, description: "Pix recebido FULANO", category: "Transfer - PIX" }))).toBe(false);
  });
});
