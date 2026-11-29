import { createClient } from "@/lib/supabase/server";
import { autocategorize } from "@/server/autocategorize";
import { getAccounts, getTransactionHistory, getConnections, getUserCategories, getInvestments, getDebts } from "@/lib/data";
import { financialDate } from "@/lib/month-summary";
import { DashboardReal } from "./dashboard-real";
import { DashboardMock } from "./dashboard-mock";

export default async function DashboardPage() {
  const accounts = await getAccounts();
  if (accounts.length === 0) return <DashboardMock />;
  const supabase = createClient();
  await supabase.rpc("ensure_default_categories");
  await autocategorize();
  const today = financialDate();
  const [transactions, connections, categories, investments, loans] = await Promise.all([
    getTransactionHistory({ through: today }), getConnections(), getUserCategories(), getInvestments(), getDebts(),
  ]);
  return <DashboardReal today={today} accounts={accounts} transactions={transactions} connections={connections} categories={categories} investments={investments} loans={loans} />;
}
