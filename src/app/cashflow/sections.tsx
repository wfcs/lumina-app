"use client";
// Blocos do Fluxo de Caixa: faixa de indicadores, rankings, padrões, mapa de calor e mosaico.
import { Card, CardTitle } from "@/components/ui/card";
import { Money } from "@/components/ui/money";
import { shortDate } from "@/lib/format";
import type { CfTx, Ranked } from "@/lib/cashflow-stats";

const pctFmt = (v: number, digits = 0) => `${(v * 100).toLocaleString("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: digits })}%`;

export function Ledger({ k, months }: { k: { income: number; expense: number; net: number; savingsRate: number | null; perDay: number; days: number }; months: number }) {
  const cell = "p-4 sm:p-5 border-[var(--border)]";
  const lbl = "text-[11px] font-semibold text-muted uppercase tracking-[0.12em]";
  return (
    <div className="card p-0 mb-5 grid grid-cols-2 lg:grid-cols-5 overflow-hidden">
      <div className={`${cell} border-r border-b lg:border-b-0`}><div className={lbl}>Entradas</div><Money value={k.income} className="text-xl xl:text-2xl font-bold text-positive mt-1 block" /><div className="text-xs text-muted">{months} meses</div></div>
      <div className={`${cell} border-b lg:border-b-0 lg:border-r`}><div className={lbl}>Saídas</div><Money value={-k.expense} className="text-xl xl:text-2xl font-bold text-danger mt-1 block" /><div className="text-xs text-muted">{months} meses</div></div>
      <div className={`${cell} border-r border-b lg:border-b-0`}><div className={lbl}>Resultado</div><Money value={k.net} colorize className="text-xl xl:text-2xl font-bold mt-1 block" /><div className="text-xs text-muted">entradas − saídas</div></div>
      <div className={`${cell} border-b lg:border-b-0 lg:border-r`}><div className={lbl}>Taxa de poupança</div><div className={`num text-xl xl:text-2xl font-bold mt-1 ${k.savingsRate !== null && k.savingsRate < 0 ? "text-danger" : ""}`}>{k.savingsRate === null ? "—" : pctFmt(k.savingsRate, 1)}</div><div className="text-xs text-muted">resultado ÷ entradas</div></div>
      <div className={`${cell} col-span-2 lg:col-span-1`}><div className={lbl}>Gasto médio por dia</div><Money value={-k.perDay} className="text-xl xl:text-2xl font-bold mt-1 block" /><div className="text-xs text-muted">saídas ÷ {k.days} dias</div></div>
    </div>
  );
}

/** Lista ranqueada com barra proporcional ao 1º lugar. */
export function RankList({ title, items, sub, highlight, empty }: {
  title: string; items: Ranked[]; sub: (r: Ranked) => string; highlight?: string; empty: string;
}) {
  const max = items[0]?.value ?? 0;
  return (
    <Card>
      <CardTitle>{title}</CardTitle>
      {items.length === 0 ? <p className="text-sm text-muted">{empty}</p> : (
        <ol className="space-y-2.5">
          {items.map((r, i) => (
            <li key={r.key} className="grid grid-cols-[26px_1fr_auto] gap-x-2 gap-y-1 items-baseline">
              <span className="num text-xs text-muted">{String(i + 1).padStart(2, "0")}</span>
              <span className="truncate text-sm"><b className="font-semibold">{r.label}</b> <span className="text-xs text-muted">{sub(r)}</span></span>
              <Money value={-r.value} className="text-sm font-semibold" />
              <span className="col-start-2 col-span-2 h-1.5 rounded-full bg-[var(--card-2)] overflow-hidden">
                <i className="block h-full rounded-full origin-left animate-[grow_.9s_cubic-bezier(.22,1,.36,1)_both]"
                  style={{
                    width: `${max ? (r.value / max) * 100 : 0}%`,
                    background: r.label === highlight ? "repeating-linear-gradient(45deg,var(--warn) 0 4px,transparent 4px 8px)" : i === 0 ? "var(--accent-fill)" : "var(--accent)",
                  }} />
              </span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

export function Note({ big, title, children }: { big: string; title: string; children: React.ReactNode }) {
  return (
    <div className="border-l-4 border-[var(--accent-fill)] pl-3.5 py-1">
      <div className="num text-3xl font-bold leading-tight">{big}</div>
      <div className="font-semibold text-sm">{title}</div>
      <p className="text-xs text-muted mt-0.5">{children}</p>
    </div>
  );
}

const DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const SEMANAS = ["1–7", "8–14", "15–21", "22–28", "29–31"];

export function Heatmap({ grid }: { grid: number[][] }) {
  const max = Math.max(1, ...grid.flat());
  return (
    <div>
      <div className="text-[11px] font-semibold text-muted uppercase tracking-[0.12em] mb-2">Quando o dinheiro sai · dia da semana × dias do mês</div>
      <div className="grid grid-cols-[44px_repeat(7,1fr)] gap-1 text-[11px]" role="table" aria-label="Saídas por dia da semana e semana do mês">
        <span />
        {DIAS.map((d) => <span key={d} className="text-center text-muted">{d}</span>)}
        {grid.map((row, w) => (
          <div key={w} className="contents" role="row">
            <span className="text-muted self-center">{SEMANAS[w]}</span>
            {row.map((v, d) => (
              <span key={d} role="cell" title={`${DIAS[d]}, dias ${SEMANAS[w]}`}
                className="aspect-[1.6] rounded-md"
                style={{ background: `color-mix(in srgb, var(--accent) ${Math.round(8 + (v / max) * 87)}%, transparent)` }} />
            ))}
          </div>
        ))}
      </div>
      <p className="text-[11px] text-muted mt-2">Cor mais forte = mais saída. Picos nos dias 1–10 costumam ser boletos e parcelas, não hábito.</p>
    </div>
  );
}

export function TopTx({ txs }: { txs: CfTx[] }) {
  return (
    <div>
      <div className="text-[11px] font-semibold text-muted uppercase tracking-[0.12em] mb-2">Top 10 transações</div>
      <ol className="space-y-1.5">
        {txs.map((t, i) => (
          <li key={t.id} className="grid grid-cols-[26px_1fr_auto] gap-2 items-baseline text-sm">
            <span className="num text-xs text-muted">{String(i + 1).padStart(2, "0")}</span>
            <span className="truncate">{t.description || "—"} <span className="text-xs text-muted">{shortDate(t.date)}</span></span>
            <Money value={t.amount} className="font-semibold text-danger" />
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Mosaico "para onde foi o dinheiro": largura mínima, nome em até 2 linhas, valor inteiro (título com valor completo). */
export function Mosaic({ items }: { items: { name: string; value: number; color: string }[] }) {
  const max = items[0]?.value ?? 1;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((c) => (
        <div key={c.name} title={c.name}
          className="rounded-xl px-3 py-2.5 flex flex-col justify-between gap-2 min-h-[84px] min-w-[136px] flex-grow"
          style={{ background: c.color, color: c.color.replace("--chart-", "--on-chart-"), flexBasis: `${Math.max(136, (c.value / max) * 280)}px`, maxWidth: 320 }}>
          <span className="text-xs font-semibold leading-tight line-clamp-2">{c.name}</span>
          <Money value={c.value} className="font-bold" />
        </div>
      ))}
    </div>
  );
}
