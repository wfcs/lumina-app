// Regras de categorização: reconhecer a pessoa/estabelecimento e aplicar regra → categoria.
import { describe, it, expect } from "vitest";
import { counterpartyOf, normalize, buildRule, matches, planRuleApplication, type RuleTx } from "@/lib/rules";

const tx = (p: Partial<RuleTx>): RuleTx => ({
  id: "t", description: "", amount: -100, category_id: null, category_source: null, counterparty_name: null, ...p,
});

describe("counterpartyOf", () => {
  it("usa o recebedor gravado pelo sync quando existe", () => {
    expect(counterpartyOf(tx({ counterparty_name: "MARIA SILVA", description: "Pix" }))).toBe("MARIA SILVA");
  });
  it("Nubank: 'Transferência enviada pelo Pix - NOME - doc - banco'", () => {
    expect(counterpartyOf(tx({ description: "Transferência enviada pelo Pix - MARIA SILVA - •••.123.456-•• - ITAÚ" }))).toBe("MARIA SILVA");
  });
  it("Itaú: 'PIX TRANSF MARIA S12/11' tira prefixo e data", () => {
    expect(counterpartyOf(tx({ description: "PIX TRANSF MARIA S12/11" }))).toBe("MARIA S");
  });
  it("formatos reais sem traço: 'pelo Pix NOME' e 'Compra no débitoLOJA'", () => {
    expect(counterpartyOf(tx({ description: "Transferência enviada pelo Pix JOSE DA SILVA" }))).toBe("JOSE DA SILVA");
    expect(counterpartyOf(tx({ description: "Transferência Recebida|Pix ANA PAULA" }))).toBe("ANA PAULA");
    expect(counterpartyOf(tx({ description: "Compra no débitoCASA DO PAO" }))).toBe("CASA DO PAO");
    expect(counterpartyOf(tx({ description: "Compra no débito|CASA DO PAO" }))).toBe("CASA DO PAO");
  });
  it("compra comum: descrição sem números finais", () => {
    expect(counterpartyOf(tx({ description: "Compra no débito - Mercado Bom Preço" }))).toBe("Mercado Bom Preço");
    expect(counterpartyOf(tx({ description: "UBER *TRIP 1234" }))).toBe("UBER *TRIP");
    expect(counterpartyOf(tx({ description: "Pagamento de boleto CONDOMINIO XYZ" }))).toBe("CONDOMINIO XYZ");
  });
});

describe("normalize", () => {
  it("ignora acento, caixa e espaços extras", () => {
    expect(normalize("  João   da SILVA ")).toBe("joao da silva");
  });
});

describe("matches", () => {
  const rule = buildRule({ method: "pix_out", who: "Maria Silva", categoryId: "c-moradia" });
  it("casa Pix enviado para a mesma pessoa (descrição ou recebedor)", () => {
    expect(matches(rule, tx({ description: "Transferência enviada pelo Pix - MARIA SILVA - x - y" }))).toBe(true);
    expect(matches(rule, tx({ description: "PIX qualquer", counterparty_name: "maria silva" }))).toBe(true);
  });
  it("não casa Pix recebido, outra pessoa ou compra", () => {
    expect(matches(rule, tx({ description: "Transferência recebida pelo Pix - MARIA SILVA - x - y", amount: 50 }))).toBe(false);
    expect(matches(rule, tx({ description: "Transferência enviada pelo Pix - ANA PAULA - x - y" }))).toBe(false);
    expect(matches(rule, tx({ description: "Compra Maria Silva Doces" }))).toBe(false);
  });
  it("'qualquer transação' casa só pela pessoa", () => {
    const any = buildRule({ method: "any", who: "Netflix.com", categoryId: "c" });
    expect(matches(any, tx({ description: "NETFLIX.COM" }))).toBe(true);
  });
});

describe("planRuleApplication", () => {
  const rules = [
    { ...buildRule({ method: "any", who: "Netflix.com", categoryId: "c-assin" }), id: "r2", priority: 2, enabled: true },
    { ...buildRule({ method: "any", who: "Netflix.com", categoryId: "c-lazer" }), id: "r1", priority: 1, enabled: true },
    { ...buildRule({ method: "any", who: "Spotify", categoryId: "c-x" }), id: "r3", priority: 0, enabled: false },
  ];
  const txs = [
    tx({ id: "a", description: "NETFLIX.COM" }),
    tx({ id: "b", description: "NETFLIX.COM", category_id: "c-old", category_source: "user" }),
    tx({ id: "c", description: "NETFLIX.COM", category_id: "c-auto", category_source: null }),
    tx({ id: "d", description: "SPOTIFY" }),
    tx({ id: "e", description: "NETFLIX.COM", category_id: "c-lazer", category_source: "rule" }),
  ];
  it("menor prioridade vence; regra pausada não roda; manual é preservado", () => {
    expect(planRuleApplication(rules, txs)).toEqual([{ id: "a", category_id: "c-lazer" }]);
  });
  it("só sobrescreve manual quando pedido", () => {
    expect(planRuleApplication(rules, txs, { overwriteManual: true, onlyUncategorized: false }))
      .toEqual([{ id: "a", category_id: "c-lazer" }, { id: "b", category_id: "c-lazer" }, { id: "c", category_id: "c-lazer" }]);
  });
});
