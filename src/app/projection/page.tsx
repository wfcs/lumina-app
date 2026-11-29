import { getAccounts, getTransactions, getUserCategories, hasConnection } from "@/lib/data";
import { ProjectionReal } from "./projection-real";
import { ProjectionMock } from "./projection-mock";

export default async function ProjectionPage() {
  if (!(await hasConnection())) return <ProjectionMock />;
  const [accounts, transactions, categories] = await Promise.all([getAccounts(), getTransactions(8000), getUserCategories()]);
  if (transactions.length === 0) return <ProjectionMock />;
  return <ProjectionReal accounts={accounts} transactions={transactions} categories={categories} />;
}
