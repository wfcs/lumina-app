import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parseCSV } from "@/server/statement-parser";
import { statementEntries } from "@/server/statement-entries";
import { asUser, freshDb, one, USER_A, USER_B } from "./helpers";

const migration = readFileSync(join(__dirname, "../../supabase/migrations/20261128210000_append_statement.sql"), "utf8");
const csvEntries = (lines: string) => statementEntries(parseCSV("data;descricao;valor\n" + lines).transactions);

describe("importação incremental no Postgres", () => {
  let db: PGlite;

  beforeEach(async () => {
    db = await freshDb();
    for (const table of ["connections", "accounts", "transactions"]) {
      await db.exec("alter table public." + table + " enable row level security; create policy owns_row on public." + table
        + " for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());");
    }
  });

  afterEach(() => db.close());

  async function append(key: string, entries: unknown[], balance: number | null = null, balanceDate: string | null = null) {
    const row = await one<{ inserted: number }>(
      db, "select public.append_statement($1, 'Conta teste', 'BANK', 'BRL', $2, $3, $4::jsonb) as inserted",
      [key, balance, balanceDate, JSON.stringify(entries)],
    );
    return row.inserted;
  }

  it("acrescenta novos lançamentos do período sobreposto e preserva os antigos e as edições", async () => {
    await db.exec(migration);
    await asUser(db, USER_A, async () => {
      const initial = csvEntries("2026-10-01;Antiga;-1\n2026-11-02;Café;-10\n2026-11-02;Mercado;-10");
      expect(await append("csv", initial)).toBe(3);
      await db.exec("update transactions set description = 'Café revisado' where description = 'Café'");
      const overlap = csvEntries("2026-11-02;Mercado;-10\n2026-11-02;Café;-10\n2026-11-05;Nova;-2");
      expect(await append("csv", overlap)).toBe(1);
      expect(await append("csv", overlap)).toBe(0);
      const { rows } = await db.query("select description from transactions order by date, description");
      expect(rows).toEqual(["Antiga", "Café revisado", "Mercado", "Nova"].map((description) => ({ description })));
      expect(await append("csv:outra", overlap)).toBe(3);
      expect(await one(db, "select count(*)::int as n from accounts")).toEqual({ n: 2 });
    });
  });

  it("reaproveita os lançamentos anteriores e mantém separado um lançamento idêntico a mais", async () => {
    const account = await one<{ id: string }>(db, "with c as (insert into connections(user_id, pluggy_item_id) values ($1, 'manual:' || $1::uuid::text) returning id) insert into accounts(user_id, connection_id, pluggy_account_id, balance, currency) select $1, id, 'manual:' || $1::uuid::text || ':csv', 37, 'BRL' from c returning id", [USER_A]);
    await db.query("insert into transactions (user_id, account_id, pluggy_transaction_id, description, amount, date) values ($1, $2, 'manual:' || $1::uuid::text || ':2026-11-02--10-0', 'Café', -10, '2026-11-02')", [USER_A, account.id]);
    await db.exec(migration);
    await asUser(db, USER_A, async () => {
      expect(await append("csv", csvEntries("2026-11-02;Café;-10\n2026-11-02;Café;-10"))).toBe(1);
      expect(await append("csv", csvEntries("2026-11-02;Café;-10\n2026-11-02;Café;-10"))).toBe(0);
      expect(await one(db, "select statement_balance_known as known from accounts")).toEqual({ known: false });
      expect(await one(db, "select count(*)::int as n from transactions")).toEqual({ n: 2 });
    });
    await asUser(db, USER_B, async () => {
      expect(await one(db, "select count(*)::int as n from transactions")).toEqual({ n: 0 });
      expect(await append("csv", csvEntries("2026-11-02;Café;-10"))).toBe(1);
    });
  });

  it("preserva saldo mais recente quando o próximo arquivo é antigo ou não tem saldo", async () => {
    await db.exec(migration);
    await asUser(db, USER_A, async () => {
      const current = [{ fitid: "ofx-1", date: "2026-11-15", amount: -1, description: "Compra" }];
      expect(await append("ofx", statementEntries(current), 125, "2026-11-15")).toBe(1);
      expect(await append("ofx", statementEntries([{ ...current[0], date: "2026-11-10" }]), 90, "2026-11-10")).toBe(0);
      await append("ofx", statementEntries(current));
      expect(await one(db, "select balance::int, statement_balance_date::text as day from accounts")).toEqual({ balance: 125, day: "2026-11-15" });
    });
  });

  it("não deixa conta ou conexão persistir se gravar um lançamento falhar", async () => {
    await db.exec(migration);
    await asUser(db, USER_A, async () => {
      await db.exec("savepoint before_import");
      await expect(append("csv", [{ ...csvEntries("2026-11-02;Café;-10")[0], posted_on: "data inválida" }])).rejects.toThrow();
      await db.exec("rollback to savepoint before_import");
      expect(await one(db, "select (select count(*)::int from connections) as conns, (select count(*)::int from accounts) as accounts")).toEqual({ conns: 0, accounts: 0 });
    });
  });
});
