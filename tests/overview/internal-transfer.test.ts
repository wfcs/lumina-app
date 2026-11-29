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
