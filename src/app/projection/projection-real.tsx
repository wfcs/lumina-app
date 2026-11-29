"use client";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardTitle } from "@/components/ui/card";
import { Money } from "@/components/ui/money";
import type { DbAccount, DbTransaction } from "@/lib/data";
import { transactionTotals } from "@/lib/month-summary";
import { brl } from "@/lib/format";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";
import { AlertTriangle, TrendingUp } from "lucide-react";

const tt = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--text)", fontSize: 12 };
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function ProjectionReal({ today, accounts, transactions }: { today: string; accounts: DbAccount[]; transactions: DbTransaction[] }) {
  const cashAccounts = accounts.filter((a) => (a.type ?? "").toUpperCase() !== "CREDIT" && a.statement_balance_known !== false);
  const start = cashAccounts.reduce((sum, account) => sum + account.balance, 0);

  const n = new Set(transactions.map((t) => t.date.slice(0, 7))).size;
  if (n === 0) {
    return <><PageHeader title="Projeção" /><Card>Sem movimentações suficientes para estimar o saldo.</Card></>;
  }
  if (cashAccounts.length === 0) {
    return <><PageHeader title="Projeção" /><Card>É preciso ter uma conta com saldo informado para estimar o saldo futuro.</Card></>;
  }
  const monthlyNet = transactionTotals(transactions).net / n;

  const now = new Date(today.slice(0, 7) + "-01T00:00:00Z");
  let bal = start;
  const future = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i + 1, 1));
    bal += monthlyNet;
    return { label: `${MES[d.getUTCMonth()]}/${String(d.getUTCFullYear()).slice(2)}`, saldo: bal };
  });
  const data = [{ label: "hoje", saldo: start }, ...future];
  const negativeMonth = future.find((d) => d.saldo < 0);

  return (
    <div>
      <PageHeader title="Projeção" subtitle="Estimativa de saldo dos próximos 6 meses (com base no seu histórico)" />

      <div className="grid sm:grid-cols-3 gap-3 mb-5">
        <Card><CardTitle>Saldo atual</CardTitle><Money value={start} countUp className="text-2xl font-bold" /><p className="text-xs text-muted mt-1">contas com saldo informado (sem cartões)</p></Card>
        <Card><CardTitle>Resultado médio/mês</CardTitle><Money value={monthlyNet} colorize countUp className="text-2xl font-bold" /><p className="text-xs text-muted mt-1">média de {n} {n === 1 ? "mês" : "meses"}</p></Card>
        <Card><CardTitle>Saldo em 6 meses</CardTitle><Money value={future[5].saldo} colorize countUp className="text-2xl font-bold" /><p className="text-xs text-muted mt-1">projetado</p></Card>
      </div>

      {negativeMonth ? (
        <div className="rounded-xl border border-danger/30 bg-danger/10 p-4 mb-5 flex items-center gap-2 text-sm"><AlertTriangle size={18} className="text-danger shrink-0" /><span>Seu saldo projetado fica negativo em <b>{negativeMonth.label}</b>. Reveja gastos recorrentes.</span></div>
      ) : (
        <div className="rounded-xl border border-[var(--mint)]/30 bg-[var(--mint)]/10 p-4 mb-5 flex items-center gap-2 text-sm"><TrendingUp size={18} className="text-[var(--mint)] shrink-0" /><span>Saldo projetado positivo nos próximos 6 meses, mantendo o ritmo atual.</span></div>
      )}

      <Card>
        <CardTitle>Saldo projetado</CardTitle>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <defs><linearGradient id="pj" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3E7B4F" stopOpacity={0.3} /><stop offset="100%" stopColor="#3E7B4F" stopOpacity={0} /></linearGradient></defs>
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: "var(--muted)" }} axisLine={false} tickLine={false} />
              <YAxis width={64} tick={{ fontSize: 11, fill: "var(--muted)" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => brl(v).replace(",00", "")} />
              <Tooltip contentStyle={tt} formatter={(v: number) => brl(v)} />
              <ReferenceLine y={0} stroke="#F0839F" strokeDasharray="4 4" strokeOpacity={0.5} />
              <Area type="monotone" dataKey="saldo" stroke="var(--accent)" strokeWidth={2.5} fill="url(#pj)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <p className="text-xs text-muted mt-3">Projeção linear: saldo atual + resultado médio mensal (média do histórico disponível). Quanto mais meses, mais precisa.</p>
      </Card>
    </div>
  );
}
