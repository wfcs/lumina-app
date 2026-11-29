import { beforeEach, describe, expect, it, vi } from "vitest";
import { getTransactionHistory } from "@/lib/data";
import type { DbTransaction } from "@/lib/data";

const { from } = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: () => ({ from }) }));

const row = (id: string, date: string): DbTransaction => ({
  id, date, account_id: "account", amount: 1, description: null, type: null, category: null, category_id: null,
});

function mockPage(data: DbTransaction[] | null, error?: object) {
  const query = {
    select: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(), lte: vi.fn().mockReturnThis(), or: vi.fn().mockReturnThis(),
    then: (resolve: (result: unknown) => unknown) => Promise.resolve({ data, error }).then(resolve),
  };
  from.mockReturnValueOnce(query);
  return query;
}

describe("leitura do histórico de transações", () => {
  beforeEach(() => from.mockReset());

  it("continua com cursor de data e id mesmo quando o servidor devolve uma página menor", async () => {
    const newer = row("a", "2026-11-28");
    const sameDay = row("b", "2026-11-28");
    const older = row("c", "2026-11-25");
    const first = mockPage([newer]);
    const second = mockPage([sameDay, older]);
    const last = mockPage([]);
    expect(await getTransactionHistory({ since: "2026-11-01", through: "2026-11-28" })).toEqual([newer, sameDay, older]);
    expect(first.gte).toHaveBeenCalledWith("date", "2026-11-01");
    expect(first.lte).toHaveBeenCalledWith("date", "2026-11-28");
    expect(second.or).toHaveBeenCalledWith("date.lt.2026-11-28,and(date.eq.2026-11-28,id.gt.a)");
    expect(last.or).toHaveBeenCalledWith("date.lt.2026-11-25,and(date.eq.2026-11-25,id.gt.c)");
  });

  it("não apresenta histórico incompleto como se fosse o total do período", async () => {
    mockPage([row("a", "2026-11-28")]);
    mockPage(null, { code: "offline" });
    await expect(getTransactionHistory()).rejects.toThrow("Não foi possível carregar o histórico");
  });
});
