"use client";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { useUI } from "@/lib/store";
import type { DebtPlan, RankItem } from "@/lib/debt-plan";
import { CARD_ALERT } from "@/lib/debt-plan";
import { loanLabel } from "@/lib/labels";
import { CountUp } from "@/components/fx/count-up";
import { Info } from "lucide-react";
import { SettleLine, AmortizeBox, type SettleView, type AmortView } from "./settle-ui";
import type { Tx } from "@/lib/settle";

export type SettleData = {
  bills: Record<string, SettleView>; installments: Record<string, SettleView>;
  amortizations: Record<string, AmortView>; allOut: Tx[]; monthLabel: string;
};

// Formatos pt-BR (biblioteca visual, com desvio aprovado: 1 casa na casa do mil).
const nf = (d: number) => new Intl.NumberFormat("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
const reais = (v: number) => "R$ " + nf(2).format(v);
const kpi = (v: number) => (Math.abs(v) >= 10_000 ? `R$ ${nf(1).format(v / 1000)} mil` : `R$ ${nf(0).format(v)}`);
const pct = (v: number, d = 1) => `${nf(d).format(v * 100)}%`;
const dmy = (iso: string | null) => (iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) : "—");
const my = (iso: string | null) => (iso ? iso.slice(5, 7) + "/" + iso.slice(0, 4) : "—");


function useMask() {
  const hide = useUI((s) => s.hideValues);
  return (s: string) => (hide ? "••••" : s);
}

/** Número grande dos KPIs: conta de 0 até o valor (React Bits · Count Up). */
function Kpi({ v }: { v: number }) {
  const hide = useUI((s) => s.hideValues);
  return <div className="text-[26px] font-medium num mt-2.5 mb-1 tracking-[-0.03em]">{hide ? "••••" : <CountUp to={v} format={kpi} />}</div>;
}

function Bar({ share, color, track = "var(--card-2)", h = 6 }: { share: number; color: string; track?: string; h?: number }) {
  return (
    <div className="w-full rounded-full overflow-hidden" style={{ height: h, background: track }}>
      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%`, background: color }} />
    </div>
  );
}

function Pill({ tone, children }: { tone: "danger" | "accent" | "neutral"; children: React.ReactNode }) {
  const cls = tone === "danger" ? "bg-danger/12 text-danger border-danger/20"
    : tone === "accent" ? "bg-[var(--accent)]/12 text-[var(--accent)] border-[var(--accent)]/25"
    : "bg-[var(--card-2)] text-muted border-[var(--border)]";
  return <span className={`inline-flex self-start shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${cls}`}>{children}</span>;
}

function RankRow({ item, pos, mask, settle }: { item: RankItem; pos: number; mask: (s: string) => string; settle: SettleData }) {
  const focus = item.kind === "bills" || item.action === "amortizar";
  return (
    <div className="flex gap-3 py-3 border-b border-[var(--border)] last:border-0">
      <span className="grid place-items-center h-6 w-6 shrink-0 rounded-full text-[11px] font-semibold"
        style={focus ? { background: "var(--accent-fill)", color: "var(--on-accent)" } : { background: "var(--card-2)", color: "var(--muted)" }}>{pos}</span>
      {item.kind === "bills" ? (
        <div className="flex-1 min-w-0 text-sm">
          <div className="flex items-start justify-between gap-3">
            <div>{item.action === "confirmar" ? "Faturas vencidas sem pagamento identificado" : "Pagar o total no vencimento"}</div>
            {item.action === "confirmar" && <Pill tone="danger">Dar baixa</Pill>}
          </div>
          <div className="text-xs text-muted mt-0.5">Rotativo é o crédito mais caro; a taxa do cartão não vem no Open Finance. Se já pagou, aponte a transação.</div>
          {item.bills.map((b) => {
            const key = `${b.account_id}:${b.due_date}`;
            return (
              <div key={key} className="mt-2 pt-2 border-t border-[var(--border)] first:border-0">
                <div className="text-sm">{b.institution} {mask(reais(b.total_amount))} · {item.action === "confirmar" ? "venceu" : "vence"} {dmy(b.due_date)}</div>
                {settle.bills[key] && <SettleLine v={settle.bills[key]} all={settle.allOut} />}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex-1 min-w-0 text-sm">
          <div className="flex items-start justify-between gap-3">
            <div>{item.action === "amortizar" ? "Amortizar" : "Manter em dia"} {loanLabel(item.name)} · {pct(item.rate, 2)} a.m.</div>
            {item.action === "amortizar" && <Pill tone="accent">Amortizar</Pill>}
          </div>
          <div className="flex items-center gap-2 mt-1.5">
            <Bar share={item.interestShare} color={item.action === "amortizar" ? "var(--accent)" : "var(--peach)"} />
            <span className="text-xs text-muted num w-28 text-right shrink-0">{pct(item.interestShare)} dos juros</span>
          </div>
          {item.action === "amortizar" && (
            <>
              <div className="text-xs text-muted mt-1">Cada R$ 1.000 amortizados = {mask(reais(item.savingPer1000))} a menos de juros por mês.</div>
              {settle.amortizations[item.loanId] && <AmortizeBox debtId={item.loanId} v={settle.amortizations[item.loanId]} all={settle.allOut} />}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function DebtsReal({ plan, asOf, banks, settle }: { plan: DebtPlan; asOf: string | null; banks: string[]; settle: SettleData }) {
  const mask = useMask();
  const k = plan.kpis;
  const top = plan.ranking.find((r) => r.kind === "loan");
  const asOfTxt = asOf ? new Date(asOf).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

  if (plan.activeLoans.length === 0 && plan.cards.length === 0) {
    return (
      <Card><div className="text-sm">Nenhum empréstimo ou cartão encontrado. Conecte um banco e clique em <b>Atualizar</b> (↻) no topo.</div></Card>
    );
  }

  return (
    <div>
      <PageHeader title="Dívidas" subtitle={`Cartões e empréstimos · dados até ${asOfTxt} · ${banks.join(" e ") || "Open Finance"}`}
        lede={<>Você deve <span className="hl">{mask(kpi(k.totalOwed))}</span>{top && top.kind === "loan" ? <>. {pct(top.interestShare, 0)} dos juros do mês vêm de {loanLabel(top.name)}.</> : "."}</>}
        note={top && top.kind === "loan" ? `${loanLabel(top.name)} custa ${pct(top.rate, 2)} a.m. A ordem abaixo começa pelo que mais pesa em juros. Recomendação apenas: o Lumina não faz pagamentos.` : "Recomendação apenas: o Lumina não faz pagamentos."} />

      <div className="grid grid-cols-2 lg:grid-cols-4 border-b mb-6">
        <div className="py-5 pr-4 lg:px-5 lg:first:pl-0"><div className="eyebrow">Total devido</div><Kpi v={k.totalOwed} /><div className="text-xs text-muted">empréstimos {mask(kpi(k.loanBalance))} + faturas {mask(kpi(k.billsToConfirm))}</div></div>
        <div className="py-5 pr-4 lg:px-5 lg:border-l"><div className="eyebrow">Juros do mês (est.)</div><Kpi v={k.monthlyInterest} /><div className="text-xs text-muted">custo médio {pct(k.avgRate)} a.m. sobre o saldo</div></div>
        <div className="py-5 pr-4 lg:px-5 lg:border-l"><div className="eyebrow">Parcelas do mês{plan.activeLoans.some((l) => l.installmentEstimated) ? " (est.)" : ""}</div><Kpi v={k.monthlyInstallments} /><div className="text-xs text-muted">{plan.activeLoans.length} contrato(s) · último em {my(k.lastDueDate)}</div></div>
        <div className="py-5 pr-4 lg:px-5 lg:border-l"><div className="eyebrow">Faturas a confirmar</div><Kpi v={k.billsToConfirm} />
          <div className="text-xs">{k.billsToConfirmCount > 0 ? <Pill tone="danger">{k.billsToConfirmCount} sem pagamento visível</Pill> : <span className="text-muted">nenhuma pendente</span>}</div></div>
      </div>

      {plan.ranking.length > 0 && (
        <Card className="mb-4">
          <div className="font-semibold">Ordem recomendada</div>
          <div className="text-xs text-muted mb-1">O que pagar primeiro?</div>
          {plan.ranking.map((r, i) => i === 0
            ? <div key={i} className="px-3 -mx-3 my-1 rounded-xl border border-[color-mix(in_srgb,var(--accent-fill)_50%,var(--border))]"><RankRow item={r} pos={1} mask={mask} settle={settle} /></div>
            : <RankRow key={i} item={r} pos={i + 1} mask={mask} settle={settle} />)}
          {plan.settledBills.length > 0 && (
            <div className="mt-2 pt-3 border-t border-[var(--border)]">
              <div className="text-xs text-muted mb-1">Faturas já pagas (baixadas)</div>
              {plan.settledBills.map((b) => {
                const key = `${b.account_id}:${b.due_date}`;
                return settle.bills[key] ? <SettleLine key={key} v={settle.bills[key]} all={settle.allOut} label={`${b.institution} ${reais(b.total_amount)} (venc. ${dmy(b.due_date)})`} /> : null;
              })}
            </div>
          )}
        </Card>
      )}

      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        <Card>
          <div className="font-semibold">Empréstimos</div>
          <div className="text-xs text-muted mb-2">Quanto falta de cada contrato?</div>
          {plan.activeLoans.length === 0 && <p className="text-sm text-muted">Nenhum empréstimo ativo.</p>}
          {plan.activeLoans.map((l) => (
            <div key={l.id} className="py-2.5 border-b border-[var(--border)] last:border-0 text-sm">
              <div className="flex justify-between gap-3"><span className="truncate">{loanLabel(l.name)} · {pct(l.rate ?? 0, 2)} a.m.</span><span className="num font-semibold">{mask(reais(l.outstanding_balance))}</span></div>
              <div className="my-1.5"><Bar share={l.paidShare} color="var(--accent)" track="color-mix(in srgb, var(--accent) 30%, transparent)" h={8} /></div>
              <div className="text-xs text-muted">{l.installments_paid ?? 0} de {l.installments_total ?? "?"} pagas · parcela {l.installmentSource === "estimada" ? "est. " : ""}{mask(reais(l.installment))}{l.installmentSource === "contrato" ? " (contrato)" : ""} · fim {my(l.due_date)}</div>
              {settle.installments[l.id] && <SettleLine v={settle.installments[l.id]} all={settle.allOut} label={`Parcela de ${settle.monthLabel}`} />}
            </div>
          ))}
          <div className="text-xs text-muted pt-2">Cheio = parcelas pagas · claro = restantes{plan.paidOffLoans.length > 0 && ` · ${plan.paidOffLoans.length} contrato(s) quitado(s) oculto(s)`}</div>
        </Card>

        <Card>
          <div className="font-semibold">Cartões</div>
          <div className="text-xs text-muted mb-2">Quanto do limite estou usando?</div>
          {plan.cards.length === 0 && <p className="text-sm text-muted">Nenhum cartão conectado.</p>}
          {plan.cards.map((c) => (
            <div key={c.id} className="py-2.5 border-b border-[var(--border)] last:border-0 text-sm">
              <div className="flex justify-between gap-3"><span>{c.institution}</span><span className="num">{mask(reais(c.used))}{c.limit != null && <> de {mask(reais(c.limit))}</>}</span></div>
              <div className="my-1.5"><Bar share={c.utilization ?? 0} color={c.alert ? "var(--danger)" : "#A6A6A6"} h={8} /></div>
              <div className="text-xs text-muted">{c.utilization != null ? `${pct(c.utilization)} do limite` : "limite não informado"}
                {c.lastBill && <> · última fatura {mask(reais(c.lastBill.total_amount))} ({dmy(c.lastBill.due_date)})</>}</div>
            </div>
          ))}
          <div className="text-xs text-muted pt-2">Barra em cinza; vira alerta acima de {pct(CARD_ALERT, 0)} do limite.</div>
        </Card>
      </div>

      <details className="text-xs text-muted">
        <summary className="cursor-pointer inline-flex items-center gap-1"><Info size={13} /> Como calculamos</summary>
        <ul className="mt-2 space-y-1 list-disc pl-5">
          <li>Total devido = saldo devedor dos empréstimos + faturas vencidas sem pagamento visível. O limite usado do cartão não entra, para não contar a mesma compra duas vezes.</li>
          <li>Juros do mês = Σ (saldo × taxa mensal do contrato). Custo médio = juros do mês ÷ saldo total (ponderado pelo saldo, não média simples das taxas).</li>
          <li>Parcela = valor do contrato (CCB) quando cadastrado; senão o informado pelo banco; quando vem zerado, estimada pela tabela Price: saldo × i ÷ (1 − (1 + i)^−n), n = parcelas restantes. A estimativa pode diferir da real (seguro, IOF, juros desde a assinatura).</li>
          <li>Ordem: faturas vencidas sem pagamento visível → faturas abertas (pagar o total) → empréstimos da maior para a menor taxa (avalanche).</li>
          <li>&quot;Confirmar&quot; não quer dizer vencida: o pagamento pode ter sido feito e ainda não ter refletido no Open Finance.</li>
          <li>Recomendação apenas. O Lumina não faz pagamentos.</li>
        </ul>
      </details>
    </div>
  );
}
