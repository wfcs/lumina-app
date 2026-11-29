import { createClient } from "@/lib/supabase/server";
import { autocategorize } from "@/server/autocategorize";
import { getAccounts, getTransactionHistory, getUserCategories } from "@/lib/data";
import { financialDate, financialTransactions } from "@/lib/month-summary";
import { CategoriesView } from "./categories-view";

export default async function CategoriesPage() {
  const supabase = createClient();
  await supabase.rpc("ensure_default_categories");
  await autocategorize();
  const today = financialDate();
  const [accounts, history, categories] = await Promise.all([
    getAccounts(), getTransactionHistory({ through: today }), getUserCategories(),
  ]);
  const types = new Map(accounts.map((account) => [account.id, account.type]));
  const transactions = financialTransactions(history, types, today);
  return <CategoriesView today={today} transactions={transactions} categories={categories} />;
}
