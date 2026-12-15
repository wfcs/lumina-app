"use client";
import { AnimatedList } from "@/components/fx/animated-list";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { Money } from "@/components/ui/money";
import { shortDate } from "@/lib/format";
import type { DbTransaction, UserCategory } from "@/lib/data";
import { makeResolver } from "@/lib/cat-resolve";
import { categoryPtBr } from "@/lib/categories-ptbr";
import { makeIsInternal } from "@/lib/internal-transfer";
import type { RuleTx, StoredRule } from "@/lib/rules";
import { setTransactionCategory, setManyCategories, createCategoryFor } from "./actions";
import { RulePanel, Toast, type RuleSeed } from "./rule-panel";
import { RulesList } from "./rules-list";
import { Search } from "lucide-react";

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const selectCls = "h-9 px-3 rounded-[10px] border border-[var(--rule-strong)] bg-transparent text-[13px] text-[var(--text)] outline-none focus:border-[var(--accent)]";
const chipCls = (on: boolean) => `inline-flex items-center gap-2 h-9 px-3.5 rounded-full border text-[13px] font-medium ${on ? "bg-[var(--text)] text-[var(--bg)] border-transparent" : "border-[var(--rule-strong)] hover:bg-[var(--card-2)]"}`;

type View = "all" | "unc" | "rules";
const toRuleTx = (t: DbTransaction): RuleTx => ({
  id: t.id, description: t.description, amount: t.amount, category_id: t.category_id,
  category_source: t.category_source ?? null, counterparty_name: t.counterparty_name ?? null,
});

export function TransactionsReal({ transactions, categories, rules }: { transactions: DbTransaction[]; categories: UserCategory[]; rules: StoredRule[] }) {
  const router = useRouter();
  const resolver = useMemo(() => makeResolver(categories), [categories]);
  const parents = useMemo(() => categories.filter((c) => !c.parent_id), [categories]);
  const childrenOf = (id: string) => categories.filter((c) => c.parent_id === id);
  const ruleTxs = useMemo(() => transactions.map(toRuleTx), [transactions]);

  // Sugestão = categoria do banco traduzida, se existir uma categoria sua com o mesmo nome (subcategoria primeiro).
  const suggestionFor = useMemo(() => {
    const byName = new Map<string, UserCategory>();
    for (const c of [...categories].sort((a, b) => Number(!a.parent_id) - Number(!b.parent_id))) {
      const k = c.name.trim().toLowerCase();
      if (!byName.has(k)) byName.set(k, c);
    }
    return (t: DbTransaction) => (t.category ? byName.get(categoryPtBr(t.category).trim().toLowerCase()) : undefined);
  }, [categories]);

  const years = useMemo(() => Array.from(new Set(transactions.map((t) => t.date.slice(0, 4)))).sort((a, b) => b.localeCompare(a)), [transactions]);
  const catOptions = useMemo(() => Array.from(new Set(transactions.filter((t) => t.category_id).map((t) => resolver.label(t)))).sort((a, b) => a.localeCompare(b)), [transactions, resolver]);

  // Abre no mês atual (o histórico vai de mar/2025 até hoje; listar tudo de uma vez pesa a tela).
  const nowIso = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const [year, setYear] = useState(nowIso.slice(0, 4));
  const [month, setMonth] = useState(nowIso.slice(5, 7));
  const [cat, setCat] = useState("all");
  const [q, setQ] = useState("");
  const [view, setView] = useState<View>("all");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [seed, setSeed] = useState<RuleSeed | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const inPeriod = useMemo(
    () => transactions
      .filter((t) => t.date.slice(0, 4) === year)
      .filter((t) => month === "all" || t.date.slice(5, 7) === month),
    [transactions, year, month]
  );
  const uncategorized = useMemo(() => inPeriod.filter((t) => !t.category_id), [inPeriod]);
  const rows = useMemo(
    () => (view === "unc" ? uncategorized : inPeriod)
      .filter((t) => view === "unc" || cat === "all" || (t.category_id && resolver.label(t) === cat))
      .filter((t) => (t.description ?? "").toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => b.date.localeCompare(a.date)),
    [inPeriod, uncategorized, view, cat, q, resolver]
  );

  // Totais sem as transferências entre contas próprias (só mudam o dinheiro de lugar).
  const isInternal = useMemo(() => makeIsInternal(categories), [categories]);
  // Pendente (débito agendado ainda não descontado) aparece na lista, mas não soma.
  const realized = (t: DbTransaction) => !isInternal(t) && !t.pending;
  const income = rows.filter((t) => t.amount > 0 && realized(t)).reduce((s, t) => s + t.amount, 0);
  const expense = rows.filter((t) => t.amount < 0 && realized(t)).reduce((s, t) => s + Math.abs(t.amount), 0);
  const uncOut = uncategorized.filter((t) => t.amount < 0 && realized(t)).reduce((s, t) => s + Math.abs(t.amount), 0);
  const pctDone = inPeriod.length ? Math.round(((inPeriod.length - uncategorized.length) / inPeriod.length) * 100) : 100;
  const acceptable = uncategorized.map((t) => ({ t, s: suggestionFor(t) })).filter((x) => x.s);

  function flash(msg: string) { setToast(msg); setTimeout(() => setToast(null), 3200); }

  async function changeCat(t: DbTransaction, value: string) {
    setSavingId(t.id);
    try {
      let categoryId: string | null = value === "__none__" ? null : value;
      if (value === "__new__") {
        const name = window.prompt("Nome da nova categoria:");
        if (!name?.trim()) return;
        const created = await createCategoryFor(name, null);
        if (created.error || !created.id) { alert(created.error ?? "Erro ao criar."); return; }
        categoryId = created.id;
      }
      const r = await setTransactionCategory(t.id, categoryId);
      if (r.error) { alert(r.error); return; }
      if (categoryId) setSeed({ tx: { ...toRuleTx(t), category_id: categoryId, category_source: "user" }, categoryId });
      router.refresh();
    } finally { setSavingId(null); }
  }

  async function acceptAll() {
    const r = await setManyCategories(acceptable.map(({ t, s }) => ({ id: t.id, category_id: s!.id })));
    if (r.error) { alert(r.error); return; }
    flash(`${r.count} sugestão(ões) aceita(s)`);
    router.refresh();
  }

  return (
    <div>
      <PageHeader title="Transações" subtitle={`Movimentações reais · ${month === "all" ? `ano de ${year}` : `${MESES[Number(month) - 1].toLowerCase()} de ${year}`}`}
        lede={inPeriod.length === 0 ? "Nenhuma transação neste período."
          : <><span className="hl">{pctDone}%</span> do período já tem categoria. {uncategorized.length ? `Faltam ${uncategorized.length}.` : "Tudo categorizado."}</>}
        note="A sugestão vem da categoria que o banco informou. Ao trocar uma categoria, o Lumina oferece criar uma regra para as próximas." />

      <div className="flex flex-wrap items-center gap-2 py-5 border-b mb-0">
        <select value={year} onChange={(e) => setYear(e.target.value)} className={selectCls} aria-label="Ano">
          {years.length === 0 && <option value={year}>{year}</option>}
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select value={month} onChange={(e) => setMonth(e.target.value)} className={selectCls} aria-label="Mês">
          <option value="all">Todos os meses</option>
          {MESES.map((m, i) => <option key={m} value={String(i + 1).padStart(2, "0")}>{m}</option>)}
        </select>
        <button className={chipCls(view === "all")} aria-pressed={view === "all"} onClick={() => setView("all")}>Todas</button>
        <button className={chipCls(view === "unc")} aria-pressed={view === "unc"} onClick={() => setView("unc")}>
          Sem categoria
          <span className="num text-[11px] opacity-70">{uncategorized.length}</span>
        </button>
        <button className={chipCls(view === "rules")} aria-pressed={view === "rules"} onClick={() => setView("rules")}>
          Regras <span className="num text-[11px] opacity-70">{rules.length}</span>
        </button>
        {view === "all" && (
          <select value={cat} onChange={(e) => setCat(e.target.value)} className={selectCls} aria-label="Categoria">
            <option value="all">Todas as categorias</option>
            {catOptions.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
        {view !== "rules" && (
          <div className="relative flex-1 min-w-[160px] max-w-xs">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar..." aria-label="Buscar" className="w-full pl-9 pr-3 h-9 rounded-[10px] border border-[var(--rule-strong)] bg-transparent text-[13px] outline-none focus:border-[var(--accent)]" />
          </div>
        )}
      </div>

      {view === "rules" ? <RulesList rules={rules} categories={categories} allTxs={ruleTxs} /> : (
        <>
          {view === "unc" && (
            <div className="py-5 border-b grid gap-5 md:grid-cols-[auto_1fr_auto] items-center">
              <div><div className="serif text-[52px] leading-none">{uncategorized.length}</div><div className="eyebrow mt-2">sem categoria</div></div>
              <div>
                <div className="flex justify-between text-sm mb-2">
                  <span><Money value={uncOut} /> em saídas sem destino conhecido</span><span>{pctDone}% categorizado</span>
                </div>
                <div className="h-[3px] rounded-full bg-[var(--border)] overflow-hidden">
                  <div className="h-full rounded-full bg-[var(--text)] grow-once" style={{ width: `${pctDone}%` }} />
                </div>
                <p className="text-xs mt-2 text-muted">Categorize para o Fluxo de Caixa mostrar para onde o dinheiro vai de verdade. A sugestão vem da categoria do banco.</p>
              </div>
              {acceptable.length > 0 && (
                <button onClick={acceptAll} className="h-10 px-4 rounded-[10px] bg-[var(--accent-fill)] text-[var(--on-accent)] text-sm font-semibold">Aceitar {acceptable.length} sugestão(ões)</button>
              )}
            </div>
          )}

          <div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="eyebrow border-b rule-ink">
                  <tr>
                    <th className="text-left font-medium py-3 pr-3">Descrição</th>
                    <th className="text-left font-medium p-3">Categoria</th>
                    <th className="text-left font-medium p-3 hidden sm:table-cell">Data</th>
                    <th className="text-right font-medium py-3 pl-3">Valor</th>
                  </tr>
                </thead>
                <AnimatedList as="tbody">
                  {rows.length === 0 && (
                    <tr><td colSpan={4} className="p-6 text-center text-muted">
                      {view === "unc" ? <><b className="text-[var(--text)]">Tudo categorizado neste período.</b> O Fluxo de Caixa já mostra para onde o dinheiro foi.</> : "Nenhuma transação para este filtro."}
                    </td></tr>
                  )}
                  {rows.map((t) => {
                    const sug = !t.category_id ? suggestionFor(t) : undefined;
                    return (
                      <tr key={t.id} className="border-b border-[var(--border)] hover:bg-[var(--card-2)]">
                        <td className={`py-3 pr-3 ${t.category_id ? "" : "shadow-[inset_2px_0_0_var(--accent-fill)] pl-3"}`}>
                          <div>{t.description || "—"}</div>
                          <div className="text-xs text-muted sm:hidden">{shortDate(t.date)}</div>
                        </td>
                        <td className="p-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={t.category_id ?? "__none__"}
                              disabled={savingId === t.id}
                              onChange={(e) => changeCat(t, e.target.value)}
                              aria-label={`Categoria de ${t.description ?? "transação"}`}
                              className={`h-8 max-w-[180px] px-2 rounded-lg border bg-[var(--card-2)] text-xs text-[var(--text)] outline-none focus:border-[var(--accent)] disabled:opacity-50 ${t.category_id ? "border-[var(--border)]" : "border-dashed border-warn"}`}
                            >
                              <option value="__none__">Sem categoria</option>
                              {parents.map((p) => (
                                <optgroup key={p.id} label={`${p.emoji ?? ""} ${p.name}`}>
                                  <option value={p.id}>{p.name} (geral)</option>
                                  {childrenOf(p.id).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                                </optgroup>
                              ))}
                              <option value="__new__">＋ Criar nova…</option>
                            </select>
                            {sug && (
                              <span className="text-xs text-muted">sugestão{" "}
                                <button disabled={savingId === t.id} onClick={() => changeCat(t, sug.id)}
                                  className="ml-1 rounded-full border border-[color-mix(in_srgb,var(--accent-fill)_60%,var(--border))] px-2.5 py-0.5 font-medium text-[var(--text)] hover:bg-[var(--card)]">{sug.name}?</button>
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-3 hidden sm:table-cell text-muted">{shortDate(t.date)}</td>
                        <td className="py-3 pl-3 text-right">
                          {t.pending ? (
                            <span className="inline-flex flex-col items-end gap-0.5" title="Débito agendado: o banco ainda não descontou. Não entra nas saídas.">
                              <Money value={t.amount} className="text-muted" />
                              <span className="text-[11px] text-muted">a descontar</span>
                            </span>
                          ) : <Money value={t.amount} colorize />}
                        </td>
                      </tr>
                    );
                  })}
                </AnimatedList>
              </table>
            </div>
            <div className="flex flex-wrap gap-4 justify-between items-center py-4 text-sm">
              <span className="text-muted">{rows.length} transações</span>
              <div className="flex gap-4">
                <span>Entradas <Money value={income} className="text-positive font-semibold" /></span>
                <span>Saídas <Money value={-expense} className="text-danger font-semibold" /></span>
                <span>Saldo <Money value={income - expense} colorize className="font-semibold" /></span>
              </div>
            </div>
          </div>
        </>
      )}

      {seed && (
        <RulePanel key={seed.tx.id + seed.categoryId} seed={seed} allTxs={ruleTxs} categories={categories}
          onClose={() => setSeed(null)}
          onCreated={(msg) => { setSeed(null); flash(msg); router.refresh(); }} />
      )}
      {toast && <Toast msg={toast} />}
    </div>
  );
}
