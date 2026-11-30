"use client";
import { PageHeader } from "@/components/ui/page-header";
import { CardTitle, Section } from "@/components/ui/card";
import { Money } from "@/components/ui/money";
import type { DbTransaction, UserCategory } from "@/lib/data";
import { makeResolver } from "@/lib/cat-resolve";
import { money } from "@/lib/format";
import { useUI } from "@/lib/store";
import { biggestJump, heatmap, kpis, recurring, topCategories, topCounterparties, topTransactions, weekendShare, type CfTx } from "@/lib/cashflow-stats";
import { BarChart, Bar, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { BarChart3, Coins, LayoutGrid, Sparkles, Tags, Users } from "lucide-react";
import Link from "next/link";
import { Heatmap, Ledger, Mosaic, Note, RankList, TopTx } from "./sections";
import { countable, makeIsInternal } from "@/lib/internal-transfer";

const tt = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--text)", fontSize: 12 };
const PALETTE = Array.from({ length: 10 }, (_, i) => `var(--chart-${i + 1})`); // cores no globals.css, por tema
const pct = (v: number) => `${Math.round(v * 100)}%`;

export function CashflowReal({ transactions: all, categories }: { transactions: DbTransaction[]; categories: UserCategory[] }) {
  // Entre contas próprias não é entrada nem saída: fica fora de todos os números da tela.
  const transactions = countable(all, makeIsInternal(categories));
  const fmt = useUI((s) => s.amountFormat);
  const resolver = makeResolver(categories);
  const labelOf = (t: CfTx) => resolver.parentLabel(t as DbTransaction);

  // Período único para tudo na tela: os 6 meses até o mês atual (parcelas futuras ficam de fora).
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const thisMonth = today.slice(0, 7);
  const byMonth = new Map<string, { income: number; expense: number }>();
  for (const t of transactions) {
    const m = t.date.slice(0, 7);
    const cur = byMonth.get(m) ?? { income: 0, expense: 0 };
    if (t.amount >= 0) cur.income += t.amount; else cur.expense += Math.abs(t.amount);
    byMonth.set(m, cur);
  }
  const keys = Array.from(byMonth.keys()).filter((m) => m <= thisMonth).sort().slice(-6);
  const inPeriod = transactions.filter((t) => keys.includes(t.date.slice(0, 7)));
  const months = keys.map((m) => {
    const v = byMonth.get(m)!;
    return { label: m.slice(5) + "/" + m.slice(2, 4), income: Math.round(v.income), expense: Math.round(v.expense) };
  });
  const k = kpis(inPeriod, keys, today);

  const cats = topCategories(inPeriod, labelOf, 99);
  const who = topCounterparties(inPeriod, 10);
  const bigTx = topTransactions(inPeriod, 10);
  const weekend = weekendShare(inPeriod);
  const jump = biggestJump(inPeriod, labelOf, today);
  const rec = recurring(transactions.filter((t) => t.date.slice(0, 7) <= thisMonth), today);
  const unc = cats.find((c) => c.label === "Sem categoria");

  const income = new Map<string, number>();
  inPeriod.filter((t) => t.amount > 0).forEach((t) => income.set(resolver.parentLabel(t), (income.get(resolver.parentLabel(t)) ?? 0) + t.amount));
  const byIncome = Array.from(income).sort((a, b) => b[1] - a[1]).slice(0, 6);

  // Mosaico: 8 maiores + "Outros", para não virar arco-íris.
  const rest = cats.slice(8).reduce((s, c) => s + c.value, 0);
  const tiles = cats.slice(0, 8).map((c, i) => ({ name: c.label, value: c.value, color: PALETTE[i] }))
    .concat(rest > 0 ? [{ name: "Outros", value: rest, color: "var(--chart-other)" }] : []);
  const period = keys.length ? `${months[0].label} a ${months[months.length - 1].label}${keys.includes(thisMonth) ? " (mês atual parcial)" : ""}` : "";

  return (
    <div>
      <PageHeader title="Fluxo de caixa" subtitle={period}
        lede={k.net >= 0
          ? <>Em {keys.length} meses, sobraram <span className="hl">{money(k.net, fmt)}</span>.</>
          : <>Em {keys.length} meses, saiu <span className="hl">{money(-k.net, fmt)}</span> a mais do que entrou.</>}
        note="Transferências entre suas contas ficam fora das entradas e das saídas. O mês atual ainda está em andamento." />

      <Ledger k={k} months={keys.length} />

      {unc && unc.share >= 0.05 && (
        <Link href="/transactions" className="press mt-6 rounded-xl border border-[color-mix(in_srgb,var(--accent-fill)_45%,var(--border))] bg-[color-mix(in_srgb,var(--accent-fill)_10%,transparent)] p-4 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span><b>{pct(unc.share)} das saídas estão sem categoria</b> (<Money value={unc.value} />, {unc.count} transações) — os rankings abaixo ficam incompletos.</span>
          <span className="font-medium text-tang">Categorizar agora →</span>
        </Link>
      )}

      <Section>
        <CardTitle icon={BarChart3} action={<span className="text-xs text-muted">entradas em cinza · saídas em tinta · mês atual em tangerina</span>}>Entradas e saídas por mês</CardTitle>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={months} barGap={4}>
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: "var(--muted)" }} axisLine={false} tickLine={false} />
              <YAxis width={72} tick={{ fontSize: 11, fill: "var(--muted)" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => money(v, "mil")} />
              <Tooltip contentStyle={tt} cursor={{ fill: "color-mix(in srgb, var(--text) 5%, transparent)" }} formatter={(v: number, n: string) => [money(v, fmt), n === "income" ? "Entradas" : "Saídas"]} />
              <Bar dataKey="income" fill="var(--rule-strong)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
              <Bar dataKey="expense" fill="var(--text)" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                {months.map((m, i) => <Cell key={m.label} fill={i === months.length - 1 && keys.includes(thisMonth) ? "var(--accent-fill)" : "var(--text)"} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Section>

      <div className="grid lg:grid-cols-2 gap-x-14">
        <RankList icon={Tags} title="Top 10 categorias de gasto" items={cats.slice(0, 10)} highlight="Sem categoria"
          sub={(r) => `${pct(r.share)}`} empty="Sem gastos no período." />
        <RankList icon={Users} title="Top 10 pessoas e estabelecimentos" items={who}
          sub={(r) => `${r.count}×`} empty="Sem gastos no período." />
      </div>

      <Section>
        <CardTitle icon={Sparkles}>Padrões identificados</CardTitle>
        <div className="grid md:grid-cols-3 border-t">
          <Note big={pct(weekend)} title="dos gastos caem no fim de semana">Sábado + domingo ÷ todas as saídas do período, pela data do lançamento.</Note>
          {jump ? (
            <Note big={`+${pct(jump.change)}`} title={`${jump.label} acima da média`}>
              Projeção do mês (<Money value={jump.projected} />) vs. média dos 3 meses anteriores (<Money value={jump.avg} />).
            </Note>
          ) : <Note big="—" title="Nenhuma categoria acima da média">Comparação do mês atual (projetado) com a média dos 3 meses anteriores.</Note>}
          <Note big={String(rec.count)} title="gastos recorrentes detectados">
            {rec.count ? <>Somam <Money value={rec.monthly} />/mês{rec.items[0] ? `, o maior é ${rec.items[0].label}` : ""}. </> : null}
            Mesmo recebedor e valor ±5% por 3+ meses seguidos.
          </Note>
        </div>
        <div className="grid lg:grid-cols-[1.2fr_1fr] gap-10 mt-8">
          <Heatmap grid={heatmap(inPeriod)} />
          <TopTx txs={bigTx} />
        </div>
      </Section>

      <div className="grid lg:grid-cols-[1fr_2fr] gap-x-14">
        <Section>
          <CardTitle icon={Coins} action={<Money value={k.income} className="text-positive" />}>Receitas</CardTitle>
          <div className="space-y-2 mt-1">
            {byIncome.length === 0 && <p className="text-sm text-muted">Nenhuma entrada no período.</p>}
            {byIncome.map(([name, value]) => (
              <div key={name} className="flex items-center gap-2 text-sm py-2.5 border-b">
                
                <span className="flex-1 truncate">{name}</span>
                <Money value={value} />
              </div>
            ))}
          </div>
        </Section>
        <Section>
          <CardTitle icon={LayoutGrid}>Para onde foi o dinheiro</CardTitle>
          {tiles.length === 0 ? <p className="text-sm text-muted">Sem gastos no período.</p> : <Mosaic items={tiles} />}
        </Section>
      </div>
    </div>
  );
}
