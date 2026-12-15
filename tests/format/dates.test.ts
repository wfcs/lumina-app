import { describe, it, expect } from "vitest";
import { shortDate, monthLabel } from "@/lib/format";

// "2026-12-15" é data de calendário: não pode virar 14/12 pelo fuso (UTC → Brasília).
describe("datas de calendário sem deslocamento de fuso", () => {
  it("shortDate mantém o dia", () => {
    process.env.TZ = "America/Sao_Paulo";
    expect(shortDate("2026-12-15")).toMatch(/^15/);
    expect(shortDate("2026-12-01")).toMatch(/^01/);
  });
  it("monthLabel mantém o mês no dia 1", () => {
    expect(monthLabel("2026-12-01")).toMatch(/dez/);
  });
  it("aceita data com horário", () => {
    expect(shortDate("2026-12-15T10:37:16.007Z")).toMatch(/^15/);
  });
});
