import { createClient } from "@/lib/supabase/server";
import { activeAccounts } from "./active-accounts";

export interface DbAccount {
  id: string; connection_id: string; type: string | null; subtype: string | null;
  name: string | null; number: string | null; balance: number; credit_limit: number | null; currency: string;
  statement_balance_known?: boolean;
}
export interface DbConnection {
  id: string; institution_name: string | null; institution_image: string | null;
  status: string; last_sync_at: string | null;
}
export interface DbTransaction {
  id: string; account_id: string; description: string | null; amount: number;
  type: string | null; date: string; category: string | null; category_id: string | null;
}

export async function hasConnection(): Promise<boolean> {
  const supabase = createClient();
  const { count } = await supabase
    .from("connections")
    .select("id", { count: "exact", head: true });
  return (count ?? 0) > 0;
}

export async function getConnections(): Promise<DbConnection[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("connections")
    .select("id, institution_name, institution_image, status, last_sync_at")
    .order("created_at");
  return data ?? [];
}

export async function getAccounts(): Promise<DbAccount[]> {
  const supabase = createClient();
  const columns = "id, connection_id, type, subtype, name, number, balance, credit_limit, currency";
  const [result, { data: conns }] = await Promise.all([
    supabase.from("accounts").select(columns + ", statement_balance_known"),
    supabase.from("connections").select("id, status"),
  ]);
  // Permite ler as contas durante a implantação, antes da nova coluna.
  const { data } = result.error?.code === "42703"
    ? await supabase.from("accounts").select(columns)
    : result;
  const accounts = (data ?? []) as DbAccount[];
  return activeAccounts(accounts, conns ?? []).map((account) => ({
    ...account,
    balance: account.statement_balance_known === false ? 0 : Number(account.balance ?? 0),
  }));
}

const TRANSACTION_COLUMNS = "id, account_id, description, amount, type, date, category, category_id";

type TransactionWindow = { since?: string; through?: string; limit?: number };

async function readTransactions({ since, through, limit = Infinity }: TransactionWindow): Promise<DbTransaction[]> {
  const supabase = createClient();
  const rows: DbTransaction[] = [];
  let cursor: DbTransaction | undefined;
  while (rows.length < limit) {
    let query = supabase.from("transactions").select(TRANSACTION_COLUMNS)
      .order("date", { ascending: false }).order("id")
      .limit(Math.min(limit - rows.length, 1000));
    if (since) query = query.gte("date", since);
    if (through) query = query.lte("date", through);
    if (cursor) query = query.or("date.lt." + cursor.date + ",and(date.eq." + cursor.date + ",id.gt." + cursor.id + ")");
    const { data, error } = await query;
    if (error) throw new Error("Não foi possível carregar o histórico de transações.", { cause: error });
    const page = (data ?? []) as DbTransaction[];
    if (page.length === 0) break;
    rows.push(...page);
    cursor = page[page.length - 1];
  }
  return rows;
}

export function getTransactions(limit = 200): Promise<DbTransaction[]> {
  return readTransactions({ limit });
}

export function getTransactionHistory(window: Omit<TransactionWindow, "limit"> = {}): Promise<DbTransaction[]> {
  return readTransactions(window);
}

export interface UserCategory {
  id: string; parent_id: string | null; name: string; emoji: string | null; is_default: boolean;
}
export async function getUserCategories(): Promise<UserCategory[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("user_categories")
    .select("id, parent_id, name, emoji, is_default")
    .order("created_at");
  return data ?? [];
}

export interface CardSetting { account_id: string; closing_day: number; due_day: number; }
export async function getCardSettings(): Promise<CardSetting[]> {
  const supabase = createClient();
  const { data } = await supabase.from("card_settings").select("account_id, closing_day, due_day");
  return data ?? [];
}

export interface DbDebt {
  id: string; name: string; outstanding_balance: number; rate: number | null;
  installments_total: number | null; installments_paid: number | null;
  installment_amount: number | null; due_date: string | null; updated_at: string | null;
  contract_installment: number | null;
}
export async function getDebts(): Promise<DbDebt[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("debts")
    .select("id, name, outstanding_balance, rate, installments_total, installments_paid, installment_amount, due_date, updated_at, contract_installment");
  return (data ?? []).map((d: any) => ({ ...d, outstanding_balance: Number(d.outstanding_balance), rate: d.rate == null ? null : Number(d.rate),
    contract_installment: d.contract_installment == null ? null : Number(d.contract_installment) }));
}

export interface DbCardBill { account_id: string; due_date: string | null; total_amount: number; status: string }
export async function getCardBills(): Promise<DbCardBill[]> {
  const supabase = createClient();
  const { data } = await supabase.from("card_bills").select("account_id, due_date, total_amount, status");
  return (data ?? []).map((b: any) => ({ ...b, total_amount: Number(b.total_amount) }));
}

export interface DbInvestment { id: string; connection_id: string | null; name: string; type: string | null; balance: number }
export async function getInvestments(): Promise<DbInvestment[]> {
  const supabase = createClient();
  const [{ data }, { data: conns }] = await Promise.all([
    supabase.from("investments").select("id, connection_id, name, type, balance"),
    supabase.from("connections").select("id, status"),
  ]);
  const rows = (data ?? []).map((i: any) => ({ ...i, balance: Number(i.balance) }));
  return activeAccounts(rows, conns ?? []);
}

export interface DbSettlement { id: string; kind: "bill" | "installment" | "amortization"; target_key: string; transaction_id: string | null; source: "manual" | "rejected"; amount: number | null; created_at: string }
export async function getSettlements(): Promise<DbSettlement[]> {
  const supabase = createClient();
  const { data } = await supabase.from("debt_settlements").select("id, kind, target_key, transaction_id, source, amount, created_at");
  return (data ?? []).map((s: any) => ({ ...s, amount: s.amount == null ? null : Number(s.amount) }));
}

/** Saídas e entradas das contas (não cartão) dos últimos `days` dias: base para a baixa de dívidas. */
export async function getBankTransactions(days = 120): Promise<{ id: string; date: string; amount: number; description: string | null }[]> {
  const supabase = createClient();
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const accounts = await getAccounts();
  const ids = accounts.filter((a) => (a.type ?? "").toUpperCase() !== "CREDIT").map((a) => a.id);
  if (ids.length === 0) return [];
  const { data } = await supabase.from("transactions").select("id, date, amount, description")
    .in("account_id", ids).gte("date", since).order("date", { ascending: false }).limit(1000);
  return (data ?? []).map((t: any) => ({ ...t, amount: Number(t.amount) }));
}
