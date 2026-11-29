import { getAccounts, getTransactionHistory, hasConnection } from "@/lib/data";
import { financialDate, financialTransactions, recentMonths } from "@/lib/month-summary";
import { ProjectionReal } from "./projection-real";
import { ProjectionMock } from "./projection-mock";

export default async function ProjectionPage() {
  if (!(await hasConnection())) return <ProjectionMock />;
  const today = financialDate();
  const [accounts, history] = await Promise.all([
    getAccounts(), getTransactionHistory({ since: recentMonths(today, 12)[0] + "-01", through: today }),
  ]);
  const types = new Map(accounts.map((account) => [account.id, account.type]));
  const transactions = financialTransactions(history, types, today);
  return <ProjectionReal today={today} accounts={accounts} transactions={transactions} />;
}
