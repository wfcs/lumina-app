"use client";
import Link from "next/link";
import { AreaChart, Area, ResponsiveContainer } from "recharts";
import { Money } from "@/components/ui/money";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import type { DbAccount, DbTransaction, DbConnection, UserCategory, DbInvestment, DbDebt } from "@/lib/data";
import { netWorth } from "@/lib/net-worth";
import { AnimatedList } from "@/components/fx/animated-list";
import { brl, money, shortDate } from "@/lib/format";
import { makeResolver } from "@/lib/cat-resolve";
import { useUI } from "@/lib/store";
import { useIntro } from "@/lib/use-intro";
import { ArrowRight, ArrowLeftRight, ChevronLeft, ChevronRight, CreditCard, PiggyBank, Tags, Target, TrendingUp, Wallet, type LucideIcon } from "lucide-react";
import { useRef, useState } from "react";
import { monthSummary, monthsAvailable, isCardPayment } from "@/lib/month-summary";
import { countable, makeIsInternal } from "@/lib/internal-transfer";

const PALETTE = Array.from({ length: 10 }, (_, i) => `var(--chart-${i + 1})`); // cores no globals.css, por tema
const pad = (n: number) => String(n).padStart(2, "0");

export function DashboardReal({ accounts, transactions, connections, categories, investments, loans }: { accounts: DbAccount[]; transactions: DbTransaction[]; connections: DbConnection[]; categories: UserCategory[]; investments: DbInvestment[]; loans: DbDebt[] }) {
  const resolver = makeResolver(categories);
  const connById = new Map(connections.map((c) => [c.id, c]));
  const isCredit = (a: DbAccount) => (a.type ?? "").toUpperCase() === "CREDIT";

  // Patrimônio = contas + investimentos − (cartões + empréstimos). Ver src/lib/net-worth.ts.
  const nw = netWorth({ accounts, investments, loans });
  const ativos = nw.cash; // reserva líquida (só contas)
  const patrimonio = nw.net;

  const now = new Date();
  const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(now);
  const activeConns = connections.filter((c) => c.status !== "disconnected").length;

  // Só transações de contas ativas; mês escolhido no seletor (padrão: mês atual).
  const typeByAccount = new Map(accounts.map((a) => [a.id, a.type]));
  const activeTx = transactions.filter((t) => typeByAccount.has(t.account_id) && t.date <= todayStr);
  const months = monthsAvailable(activeTx, todayStr.slice(0, 7));
  const [month, setMonth] = useState(months[0] ?? todayStr.slice(0, 7));
  const fmt = useUI((s) => s.amountFormat);
  const intro = useIntro("/");
  // Troca de mês: os números saem e entram na direção da navegação (220 ms, interrompível).
  const [swapping, setSwapping] = useState(false);
  const [dir, setDir] = useState(6);
  const swapTimer = useRef<ReturnType<typeof setTimeout>>();
  function changeMonth(next: string | undefined) {
    if (!next || next === month) return;
    setDir(next < month ? 6 : -6);
    setSwapping(true);
    clearTimeout(swapTimer.current);
    swapTimer.current = setTimeout(() => { setMonth(next); requestAnimationFrame(() => setSwapping(false)); }, 120);
  }
  const idx = months.indexOf(month);
  const monthLabel = new Date(`${month}-15T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const monthName = new Date(`${month}-15T12:00:00`).toLocaleDateString("pt-BR", { month: "long" });
  const monthYear = month.slice(0, 4);
  // Entre contas próprias não é entrada nem saída (ver src/lib/internal-transfer.ts).
  const isInternal = makeIsInternal(categories);
  const counted = countable(activeTx, isInternal);
  const moved = activeTx.filter((t) => t.date.startsWith(month) && t.amount < 0 && isInternal(t)).reduce((s, t) => s - t.amount, 0);
  const sum = monthSummary(counted, typeByAccount, month);
  const income = sum.income, expense = sum.expense;
  const monthTx = counted.filter((t) => t.date.startsWith(month) && !isCardPayment(t, typeByAccount.get(t.account_id)));

  // Distribuição por categoria — top 4
  const catMap = new Map<string, number>();
  monthTx.filter((t) => t.amount < 0).forEach((t) => {
    const k = resolver.parentLabel(t);
    catMap.set(k, (catMap.get(k) ?? 0) + Math.abs(t.amount));
  });
  const byCat = Array.from(catMap.entries())
    .map(([name, value], i) => ({ name, value, color: PALETTE[i % PALETTE.length] }))
    .sort((a, b) => b.value - a.value);
  const topCats = byCat.slice(0, 4);
  const catMax = Math.max(...topCats.map((c) => c.value), 1);

  // Fatura de cartão — maior utilização
  const creditAccts = accounts.filter(isCredit);
  const bill = creditAccts
    .map((a) => ({ a, used: Math.abs(a.balance), limit: a.credit_limit ?? 0 }))
    .sort((x, y) => y.used - x.used)[0];
  const billConn = bill ? connById.get(bill.a.connection_id) : undefined;
  const billUse = bill && bill.limit > 0 ? bill.used / bill.limit : null;

  // Contas líquidas — top 3
  const contas = accounts.filter((a) => !isCredit(a)).sort((a, b) => b.balance - a.balance).slice(0, 3);

  // Recentes — 4 últimas do mês
  const recent = [...monthTx].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);

  // Fluxo de caixa — últimos 6 meses
  const flow = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    const label = d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
    const mtx = counted.filter((t) => t.date.startsWith(key) && !isCardPayment(t, typeByAccount.get(t.account_id)));
    return {
      label,
      in: mtx.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0),
      out: mtx.filter((t) => t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0),
    };
  });
  const flowMax = Math.max(...flow.flatMap((f) => [f.in, f.out]), 1);

  // Sparkline de patrimônio — saldo acumulado das transações dos últimos ~45 dias,
  // ancorado para terminar no patrimônio atual
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 45);
  const fromStr = `${from.getFullYear()}-${pad(from.getMonth() + 1)}-${pad(from.getDate())}`;
  const periodTx = transactions.filter((t) => t.date >= fromStr).sort((a, b) => a.date.localeCompare(b.date));
  const periodNet = periodTx.reduce((s, t) => s + t.amount, 0);
  let running = patrimonio - periodNet;
  const nwSeries = [{ i: 0, value: Math.round(running) }, ...periodTx.map((t, idx) => {
    running += t.amount;
    return { i: idx + 1, value: Math.round(running) };
  })];
  const nwFirst = nwSeries[0].value;
  const nwLast = nwSeries[nwSeries.length - 1].value;
  const patrimonioDelta = nwFirst !== 0 ? ((nwLast - nwFirst) / Math.abs(nwFirst)) * 100 : 0;

  // Meta · Reserva de emergência = 6 meses de despesa mensal
  const reservaCurrent = ativos;
  const reservaTarget = expense > 0 ? expense * 6 : 0;
  const reservaPct = reservaTarget > 0 ? (reservaCurrent / reservaTarget) * 100 : 0;

  const verdict = sum.net < 0
    ? <>Você gastou <span className="hl">{money(-sum.net, fmt)}</span> a mais do que entrou.</>
    : <>Sobraram <span className="hl">{money(sum.net, fmt)}</span> no mês.</>;

  return (
    <div className={swapping ? "swapping" : ""} style={{ ["--dir" as string]: `${dir}px` }}>
      {/* Manchete: o mês */}
      <div className={intro ? "intro" : ""}>
        <header className="grid grid-cols-[1fr_auto] items-end gap-6 pb-5 border-b rule-ink">
          <div className="min-w-0">
            <p className="eyebrow mb-3.5">Visão geral · {activeConns} {activeConns === 1 ? "conexão ativa" : "conexões ativas"}</p>
            <h1 className="masthead-title text-[56px] sm:text-[80px] lg:text-[104px] capitalize">
              <span className="swap">{monthName}</span><em className="swap">{monthYear}</em>
            </h1>
          </div>
          <div className="flex items-center gap-1.5" role="group" aria-label="Mês">
            <select value={month} onChange={(e) => changeMonth(e.target.value)} aria-label="Escolher mês"
              className="hidden sm:block h-11 bg-transparent text-sm text-muted outline-none cursor-pointer pr-1">
              {months.map((m) => <option key={m} value={m}>{new Date(`${m}-15T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</option>)}
            </select>
            <button className="grid place-items-center h-11 w-11 rounded-full border border-[var(--rule-strong)] disabled:opacity-30" aria-label="Mês anterior"
              disabled={idx < 0 || idx >= months.length - 1} onClick={() => changeMonth(months[idx + 1])}><ChevronLeft size={18} strokeWidth={1.75} /></button>
            <button className="grid place-items-center h-11 w-11 rounded-full border border-[var(--rule-strong)] disabled:opacity-30" aria-label="Próximo mês"
              disabled={idx <= 0} onClick={() => changeMonth(months[idx - 1])}><ChevronRight size={18} strokeWidth={1.75} /></button>
          </div>
        </header>

        {/* Veredito */}
        <div className="grid lg:grid-cols-[7fr_5fr] gap-4 lg:gap-12 py-7 border-b">
          <h2 className="lede-title text-[30px] sm:text-[38px] lg:text-[44px] max-w-[22ch]"><span className="swap">{verdict}</span></h2>
          <p className="text-muted text-sm max-w-[46ch] self-end">
            <span className="swap">
              {sum.count} lançamentos em {monthLabel}.
              {(sum.internal > 0 || moved > 0) && <> {[sum.internal > 0 && `Pagamentos de fatura (${brl(sum.internal)})`, moved > 0 && `transferências entre suas contas (${brl(moved)})`].filter(Boolean).join(" e ")} não contam como entrada nem saída.</>}
            </span>
          </p>
        </div>
      </div>

      {/* Razão do mês */}
      <div className="grid grid-cols-1 sm:grid-cols-3 border-b">
        <LedgerCell label="Entradas" note={`o que entrou nas contas`}><Money value={sum.income} className="text-positive swap" /></LedgerCell>
        <LedgerCell label="Saídas" note="gastos, Pix enviados e parcelas"><Money value={-sum.expense} className="swap" /></LedgerCell>
        <LedgerCell label="Saldo do mês" note="entradas − saídas"><Money value={sum.net} colorize className="swap" /></LedgerCell>
      </div>
      <div className="flex justify-end">
        <Link href="/transactions" className="text-[var(--accent)] text-[13px] font-medium inline-flex items-center gap-1 min-h-[44px]">Ver transações <ArrowRight size={14} /></Link>
      </div>

      <div className="grid lg:grid-cols-[7fr_5fr] gap-x-14">
        <div>
          <Section icon={PiggyBank} title="Patrimônio"
            action={<Link href="/portfolio" className="text-[var(--accent)] text-[13px] font-medium inline-flex items-center gap-1">Detalhar <ArrowRight size={14} /></Link>}>
            <div className="flex items-baseline gap-3 flex-wrap">
              <Money value={patrimonio} className="serif text-[52px] leading-none tracking-[-0.03em]" />
              <Badge tone={patrimonioDelta >= 0 ? "positive" : "danger"}>{patrimonioDelta >= 0 ? "+" : ""}{patrimonioDelta.toFixed(1)}% em 45 dias</Badge>
            </div>
            <div className="h-24 -mx-1 mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={nwSeries}>
                  <defs><linearGradient id="pt" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.16} />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
                  </linearGradient></defs>
                  <Area type="monotone" dataKey="value" stroke="var(--text)" strokeWidth={1.6} fill="url(#pt)" isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="flex h-[5px] gap-[2px] rounded-full overflow-hidden mt-3" aria-hidden>
              <i className="block" style={{ flex: Math.max(nw.assets, 1), background: "var(--accent)" }} />
              <i className="block opacity-80" style={{ flex: Math.max(nw.debts, 0), background: "var(--danger)" }} />
            </div>
            <div className="flex justify-between text-xs text-muted mt-2 num">
              <span>Ativos {brl(nw.assets)}</span>
              <span>Dívidas {brl(nw.debts)} · cartões {brl(nw.cards)} + empréstimos {brl(nw.loans)}</span>
            </div>
          </Section>

          <Section icon={TrendingUp} title="Entradas e saídas" action={<span className="text-xs text-muted">últimos 6 meses</span>}>
            <div className="flex items-end gap-3 h-[150px] border-b border-[var(--rule-strong)]" role="img" aria-label="Entradas e saídas dos últimos 6 meses">
              {flow.map((f, i) => (
                <div key={i} className="flex-1 flex items-end justify-center gap-1 h-full" title={`${f.label}: entradas ${brl(f.in)} · saídas ${brl(f.out)}`}>
                  <div className="w-3 sm:w-4 rounded-t-[3px] bg-[var(--rule-strong)]" style={{ height: `${(f.in / flowMax) * 100}%` }} />
                  <div className="w-3 sm:w-4 rounded-t-[3px]" style={{ height: `${(f.out / flowMax) * 100}%`, background: i === flow.length - 1 ? "var(--accent-fill)" : "var(--text)" }} />
                </div>
              ))}
            </div>
            <div className="flex gap-3 mt-2">{flow.map((f, i) => <span key={i} className="flex-1 text-center text-[11px] text-muted num capitalize">{f.label}</span>)}</div>
            <div className="flex gap-5 text-xs text-muted mt-3">
              <span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-[3px] bg-[var(--rule-strong)]" />Entradas</span>
              <span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-[3px] bg-[var(--text)]" />Saídas</span>
              <span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-[3px] bg-[var(--accent-fill)]" />Saídas do mês atual</span>
            </div>
          </Section>

          <Section icon={ArrowLeftRight} title="Últimos lançamentos"
            action={<Link href="/transactions" className="text-[var(--accent)] text-[13px] font-medium inline-flex items-center gap-1">Todas <ArrowRight size={14} /></Link>}>
            {recent.length === 0 ? <p className="text-sm text-muted py-4">Nenhuma transação neste mês.</p> : (
              <AnimatedList className="border-t">
                {recent.map((t) => (
                  <div key={t.id} className="grid grid-cols-[64px_1fr_auto] gap-4 items-baseline py-3 border-b text-sm">
                    <span className="num text-xs text-muted">{shortDate(t.date)}</span>
                    <span className="min-w-0"><span className="block truncate">{t.description || "—"}</span><span className="block text-xs text-muted truncate">{resolver.label(t)}</span></span>
                    <Money value={t.amount} colorize className="text-sm" />
                  </div>
                ))}
              </AnimatedList>
            )}
          </Section>
        </div>

        <div>
          <Section icon={Tags} title="Para onde foi"
            action={<Link href="/cashflow" className="text-[var(--accent)] text-[13px] font-medium inline-flex items-center gap-1">Fluxo <ArrowRight size={14} /></Link>}>
            {topCats.length === 0 ? <p className="text-sm text-muted py-4">Sem gastos neste mês ainda.</p> : (
              <ol className="grid gap-3.5">
                {byCat.slice(0, 5).map((c, i) => (
                  <li key={c.name} className="grid grid-cols-[22px_1fr_auto] gap-x-2.5 gap-y-1.5 items-baseline text-sm">
                    <span className="num text-[11px] text-muted">{String(i + 1).padStart(2, "0")}</span>
                    <span className="truncate">{c.name}</span>
                    <Money value={c.value} className="text-sm" />
                    <span className="col-start-2 col-span-2 h-[3px] rounded-full bg-[var(--border)] overflow-hidden">
                      <i className="block h-full rounded-full grow-once" style={{ width: `${(c.value / catMax) * 100}%`, background: i === 0 ? "var(--accent-fill)" : "var(--text)" }} />
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Section>

          <Section icon={Wallet} title="Contas"
            action={<Link href="/accounts" className="text-[var(--accent)] text-[13px] font-medium inline-flex items-center gap-1">Todas <ArrowRight size={14} /></Link>}>
            {contas.length === 0 ? <p className="text-sm text-muted py-4">Nenhuma conta conectada.</p> : (
              <div className="border-t">
                {contas.map((a) => {
                  const conn = connById.get(a.connection_id);
                  return (
                    <div key={a.id} className="flex items-center gap-3 py-3 border-b">
                      <InstDot conn={conn} size={32} />
                      <div className="min-w-0">
                        <div className="text-sm truncate">{a.name || conn?.institution_name || "Conta"}</div>
                        <div className="text-xs text-muted truncate">{conn?.institution_name ?? "—"}</div>
                      </div>
                      <Money value={a.balance} className="ml-auto text-sm" />
                    </div>
                  );
                })}
              </div>
            )}
          </Section>

          <Section icon={CreditCard} title="Fatura do cartão">
            {!bill ? <p className="text-sm text-muted py-4">Nenhum cartão de crédito conectado.</p> : (
              <>
                <div className="flex items-center gap-3">
                  <InstDot conn={billConn} size={32} />
                  <span className="text-sm truncate">{bill.a.name || billConn?.institution_name || "Cartão"}</span>
                  <Money value={bill.used} className="ml-auto text-sm" />
                </div>
                {billUse !== null
                  ? <><Progress value={billUse * 100} className="mt-4" /><p className="text-xs text-muted mt-2 num">{Math.round(billUse * 100)}% de {brl(bill.limit)}</p></>
                  : <p className="text-xs text-muted mt-2">Sem limite informado</p>}
              </>
            )}
          </Section>

          <Section icon={Target} title="Reserva de emergência">
            <div className="flex items-baseline gap-2 flex-wrap">
              <Money value={reservaCurrent} className="text-lg" />
              {reservaTarget > 0 && <span className="text-sm text-muted num">de {brl(reservaTarget)}</span>}
            </div>
            {reservaTarget > 0
              ? <><Progress value={reservaCurrent} max={reservaTarget} className="mt-4" /><p className="text-xs text-muted mt-2 num">{Math.round(reservaPct)}% de 6 meses de despesa</p></>
              : <p className="text-xs text-muted mt-2">Reserva líquida atual. Registre despesas para calcular a meta de 6 meses.</p>}
          </Section>
        </div>
      </div>
    </div>
  );
}

function LedgerCell({ label, note, children }: { label: string; note: string; children: React.ReactNode }) {
  return (
    <div className="py-5 sm:px-6 sm:first:pl-0 border-t sm:border-t-0 sm:[&+&]:border-l first:border-t-0">
      <p className="eyebrow">{label}</p>
      <div className="num text-[26px] lg:text-[30px] font-medium tracking-[-0.03em] leading-tight mt-2.5 mb-1">{children}</div>
      <p className="text-xs text-muted">{note}</p>
    </div>
  );
}

function Section({ icon: Icon, title, action, children }: { icon: LucideIcon; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="pt-8 pb-2">
      <div className="flex items-center gap-2.5 mb-4">
        <span className="grid place-items-center h-[30px] w-[30px] shrink-0 rounded-lg border border-[var(--rule-strong)] text-tang"><Icon size={15} strokeWidth={1.75} /></span>
        <h3 className="serif text-[24px] leading-none">{title}</h3>
        {action && <div className="ml-auto">{action}</div>}
      </div>
      {children}
    </section>
  );
}

function InstDot({ conn, size = 20 }: { conn?: DbConnection; size?: number }) {
  const name = conn?.institution_name ?? "";
  if (conn?.institution_image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={conn.institution_image} alt={name} className="rounded-lg shrink-0 object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <div className="rounded-lg grid place-items-center text-[var(--on-accent)] shrink-0 font-semibold bg-[var(--accent-fill)]"
      style={{ width: size, height: size, fontSize: size * 0.42 }} title={name || "Conta"}>
      {(name || "•").charAt(0).toUpperCase()}
    </div>
  );
}
