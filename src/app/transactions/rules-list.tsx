"use client";
// Lista das regras de categorização: pausar, reativar e apagar.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Card, CardTitle } from "@/components/ui/card";
import type { UserCategory } from "@/lib/data";
import { matches, type RuleTx, type StoredRule } from "@/lib/rules";
import { deleteRule, setRuleEnabled } from "./actions";

export function RulesList({ rules, categories, allTxs }: { rules: StoredRule[]; categories: UserCategory[]; allTxs: RuleTx[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const catName = (id: string) => categories.find((c) => c.id === id)?.name ?? "categoria apagada";

  async function run(id: string, fn: () => Promise<{ error?: string }>) {
    setBusy(id);
    try { const r = await fn(); if (r.error) alert(r.error); router.refresh(); } finally { setBusy(null); }
  }

  return (
    <Card>
      <CardTitle>Regras de categorização</CardTitle>
      <p className="text-sm text-muted -mt-2 mb-3">
        Rodam a cada atualização, em ordem, só nas transações sem categoria. Nunca mudam o que você categorizou à mão.
        Para criar uma, troque a categoria de uma transação.
      </p>
      {rules.length === 0 ? (
        <p className="text-sm text-muted py-6 text-center">Nenhuma regra ainda.</p>
      ) : (
        <ul>
          {rules.map((r) => {
            const n = allTxs.filter((t) => matches(r, t)).length;
            return (
              <li key={r.id} className="grid grid-cols-[1fr_auto_auto] gap-3 items-center py-3 border-b border-[var(--border)] last:border-0">
                <div className={r.enabled ? "" : "opacity-60"}>
                  <div className="font-semibold first-letter:uppercase">{r.name} <span className="text-muted font-normal">→</span> {catName(r.actions.category_id)}</div>
                  <div className="text-xs text-muted">casa com {n} transação(ões) do histórico</div>
                </div>
                <button disabled={busy === r.id} onClick={() => run(r.id, () => setRuleEnabled(r.id, !r.enabled))}
                  className="text-xs font-bold rounded-full px-3 py-1 bg-[var(--card-2)] hover:outline hover:outline-1 hover:outline-[var(--accent)]">
                  {r.enabled ? "ativa" : "pausada"}
                </button>
                <button disabled={busy === r.id} aria-label={`Apagar regra ${r.name}`}
                  onClick={() => confirm("Apagar esta regra? As transações já categorizadas por ela continuam como estão.") && run(r.id, () => deleteRule(r.id))}
                  className="p-2 rounded-lg text-muted hover:text-danger hover:bg-[var(--card-2)]"><Trash2 size={15} /></button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
