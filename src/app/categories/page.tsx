import { createClient } from "@/lib/supabase/server";
import { getTransactions, getUserCategories } from "@/lib/data";
import { CategoriesView } from "./categories-view";

export default async function CategoriesPage() {
  let [transactions, categories] = await Promise.all([getTransactions(2000), getUserCategories()]);
  // Conta nova que ainda não sincronizou: cria as categorias padrão só quando faltam.
  if (categories.length === 0) {
    await createClient().rpc("ensure_default_categories");
    categories = await getUserCategories();
  }
  return <CategoriesView transactions={transactions} categories={categories} />;
}
