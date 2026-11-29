// Memória de cálculo do Fluxo de Caixa (docs/mapa_execucao_transacoes_fluxo.md §3).
import { describe, it, expect } from "vitest";
import { biggestJump, heatmap, kpis, periodDays, recurring, topCategories, topCounterparties, topTransactions, weekendShare, type CfTx } from "@/lib/cashflow-stats";

let n = 0;
const t = (date: string, amount: number, description = "X", category_id: string | null = "c1"): CfTx =>
  ({ id: String(++n), date, amount, description, category_id });
const label = (x: CfTx) => (x.category_id === "c1" ? "Moradia" : x.category_id === "c2" ? "Mercado" : "Outra");

describe("kpis", () => {
  it("entradas, saídas, resultado, poupança e gasto por dia", () => {
    const k = kpis([t("2026-10-05", 1000), t("2026-10-06", -300), t("2026-11-02", -100)], ["2026-10", "2026-11"], "2026-11-10");
    expect(k.income).toBe(1000);
    expect(k.expense).toBe(400);
    expect(k.net).toBe(600);
    expect(k.savingsRate).toBeCloseTo(0.6);
    expect(k.days).toBe(41); // 31 de outubro + 10 de novembro
    expect(k.perDay).toBeCloseTo(400 / 41);
  });
  it("sem entradas a taxa de poupança é nula (não divide por zero)", () => {
    expect(kpis([t("2026-10-05", -10)], ["2026-10"], "2026-12-01").savingsRate).toBeNull();
  });
  it("mês fechado conta o mês inteiro", () => {
    expect(periodDays(["2026-02"], "2026-11-10")).toBe(28);
  });
});

describe("rankings", () => {
  const txs = [
    t("2026-11-01", -500, "Aluguel", "c1"), t("2026-11-02", -200, "Mercado Bom", "c2"),
    t("2026-11-03", -300, "Transferência enviada pelo Pix - ANA - x - y", null), t("2026-11-04", 900, "Salário"),
    t("2026-11-05", -100, "Transferência enviada pelo Pix - Ana - x - y", null),
  ];
  it("top categorias com 'Sem categoria' como linha própria e % do total de saídas", () => {
    const r = topCategories(txs, label);
    expect(r.map((x) => [x.label, x.value])).toEqual([["Moradia", 500], ["Sem categoria", 400], ["Mercado", 200]]);
    expect(r[0].share).toBeCloseTo(500 / 1100);
  });
  it("top pessoas junta grafias diferentes do mesmo nome", () => {
    const r = topCounterparties(txs);
    expect(r[0]).toMatchObject({ value: 500 });
    expect(r.find((x) => x.key === "ana")).toMatchObject({ value: 400, count: 2 });
  });
  it("top transações: maiores saídas, sem entradas", () => {
    expect(topTransactions(txs, 2).map((x) => x.amount)).toEqual([-500, -300]);
  });
});

describe("padrões", () => {
  it("fim de semana = saídas de sáb+dom ÷ saídas", () => {
    // 2026-11-28 é sábado, 2026-11-29 domingo, 2026-11-30 segunda
    expect(weekendShare([t("2026-11-28", -30), t("2026-11-29", -20), t("2026-11-30", -50)])).toBeCloseTo(0.5);
  });
  it("categoria que mais subiu usa projeção do mês parcial", () => {
    const txs = ["2026-08", "2026-09", "2026-10"].map((m) => t(`${m}-10`, -300, "x", "c2"))
      .concat([t("2026-11-05", -200, "x", "c2")]);
    const j = biggestJump(txs, label, "2026-11-10");
    // projeção: 200 ÷ 10 dias × 30 = 600; média 300 → +100%
    expect(j).toMatchObject({ label: "Mercado", projected: 600, avg: 300 });
    expect(j!.change).toBeCloseTo(1);
  });
  it("ignora categoria com média < R$ 100", () => {
    const txs = ["2026-08", "2026-09", "2026-10"].map((m) => t(`${m}-10`, -50, "x", "c2")).concat([t("2026-11-05", -500, "x", "c2")]);
    expect(biggestJump(txs, label, "2026-11-10")).toBeNull();
  });
  it("recorrente: mesmo recebedor, valor ±5%, 3 meses seguidos", () => {
    const txs = [t("2026-09-20", -55.9, "NETFLIX.COM"), t("2026-10-20", -55.9, "NETFLIX.COM"), t("2026-11-20", -57, "NETFLIX.COM"),
      t("2026-09-01", -100, "Loja A"), t("2026-10-01", -400, "Loja A"), t("2026-11-01", -100, "Loja A")];
    const r = recurring(txs, "2026-11-25");
    expect(r.count).toBe(1);
    expect(r.items[0].label).toBe("NETFLIX.COM");
    expect(r.monthly).toBeCloseTo(55.9);
  });
  it("mapa de calor: semana do mês × dia da semana (segunda = 0)", () => {
    const g = heatmap([t("2026-11-02", -10), t("2026-11-30", -5)]); // seg dia 2; seg dia 30
    expect(g[0][0]).toBe(10);
    expect(g[4][0]).toBe(5);
  });
});
