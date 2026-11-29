import { createClient } from "@/lib/supabase/server";
import { autocategorize } from "@/server/autocategorize";
import { getAccounts, getTransactionHistory, getUserCategories, hasConnection } from "@/lib/data";
import { financialDate, financialTransactions, recentMonths } from "@/lib/month-summary";
import { CashflowReal } from "./cashflow-real";
import { CashflowMock } from "./cashflow-mock";

export default async function CashflowPage() {
  if (!(await hasConnection())) return <CashflowMock />;
  const supabase = createClient();
  await supabase.rpc("ensure_default_categories");
  await autocategorize();
  const today = financialDate();
  const months = recentMonths(today, 6);
  const [accounts, history, categories] = await Promise.all([
    getAccounts(), getTransactionHistory({ since: months[0] + "-01", through: today }), getUserCategories(),
  ]);
  const types = new Map(accounts.map((account) => [account.id, account.type]));
  const transactions = financialTransactions(history, types, today);
  return <CashflowReal months={months} transactions={transactions} categories={categories} />;
}
