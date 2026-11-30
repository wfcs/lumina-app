import { getTransactions, getUserCategories, hasConnection } from "@/lib/data";
import { CashflowReal } from "./cashflow-real";
import { CashflowMock } from "./cashflow-mock";

export default async function CashflowPage() {
  if (!(await hasConnection())) return <CashflowMock />;
  const [transactions, categories] = await Promise.all([getTransactions(8000), getUserCategories()]);
  if (transactions.length === 0) return <CashflowMock />;
  return <CashflowReal transactions={transactions} categories={categories} />;
}
