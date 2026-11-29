// Exibição de valores: completo, abreviado "mil/mi" ou "K/M" (preferência do usuário).
import { describe, it, expect } from "vitest";
import { money } from "@/lib/format";

const nb = (s: string) => s.replace(/ /g, " "); // Intl usa espaço não separável

describe("money()", () => {
  it("completo mostra centavos", () => {
    expect(nb(money(41921.97, "full"))).toBe("R$ 41.921,97");
    expect(nb(money(-2346.42, "full"))).toBe("-R$ 2.346,42");
  });
  it("abreviado pt-BR usa mil e mi", () => {
    expect(money(41921.97, "mil")).toBe("R$ 41,9 mil");
    expect(money(1254380.1, "mil")).toBe("R$ 1,25 mi");
    expect(money(168285.72, "mil")).toBe("R$ 168 mil");
    expect(money(-2346.42, "mil")).toBe("-R$ 2,35 mil");
  });
  it("abreviado K/M", () => {
    expect(money(41921.97, "k")).toBe("R$ 41,9K");
    expect(money(1254380.1, "k")).toBe("R$ 1,25M");
  });
  it("abaixo de R$ 1.000 fica sempre completo", () => {
    expect(nb(money(999.99, "mil"))).toBe("R$ 999,99");
    expect(nb(money(-12.5, "k"))).toBe("-R$ 12,50");
  });
  it("sinal explícito (+/−) nos dois modos", () => {
    expect(nb(money(350, "full", { sign: true }))).toBe("+ R$ 350,00");
    expect(money(-41921.97, "mil", { sign: true })).toBe("- R$ 41,9 mil");
  });
  it("arredondamento não vira 1.000 mil: 999.999 → 1 mi", () => {
    expect(money(999999, "mil")).toBe("R$ 1 mi");
  });
});
