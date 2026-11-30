import { getAccounts, getTransactions, getConnections, getUserCategories, getInvestments, getDebts } from "@/lib/data";
import { DashboardReal } from "./dashboard-real";
import { DashboardMock } from "./dashboard-mock";

export default async function DashboardPage() {
  const accounts = await getAccounts();
  if (accounts.length === 0) return <DashboardMock />;
  const [transactions, connections, categories, investments, loans] = await Promise.all([
    getTransactions(8000), getConnections(), getUserCategories(), getInvestments(), getDebts(),
  ]);
  return <DashboardReal accounts={accounts} transactions={transactions} connections={connections} categories={categories} investments={investments} loans={loans} />;
}
