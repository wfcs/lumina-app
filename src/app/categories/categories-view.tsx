"use client";
import { useState } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { CategoriesReal } from "./categories-real";
import { CategoryManager } from "./category-manager";
import type { DbTransaction, UserCategory } from "@/lib/data";

export function CategoriesView({ transactions, categories }: { transactions: DbTransaction[]; categories: UserCategory[] }) {
  const [tab, setTab] = useState<"view" | "manage">("view");
  return (
    <div>
      <PageHeader title="Categorias" subtitle={tab === "view" ? "Seus gastos por categoria (dados reais)" : "Cadastre e organize categorias e subcategorias"} />
      <div className="inline-flex rounded-full border border-[var(--rule-strong)] p-0.5 my-5">
        <button onClick={() => setTab("view")} className={`px-3 py-1.5 rounded-full text-[13px] font-medium ${tab === "view" ? "bg-[var(--text)] text-[var(--bg)]" : "text-muted"}`}>Visão</button>
        <button onClick={() => setTab("manage")} className={`px-3 py-1.5 rounded-full text-[13px] font-medium ${tab === "manage" ? "bg-[var(--text)] text-[var(--bg)]" : "text-muted"}`}>Gerenciar</button>
      </div>
      {tab === "view" ? <CategoriesReal transactions={transactions} categories={categories} /> : <CategoryManager categories={categories} />}
    </div>
  );
}
