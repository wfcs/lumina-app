"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUI } from "@/lib/store";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, ArrowLeftRight, Repeat, TrendingUp, Wallet,
  Receipt, Tags, Target, LineChart, PiggyBank, X, LogOut, HandCoins,
} from "lucide-react";

// Menu em papel: grupos com rótulo, ícone + texto, item ativo com traço tangerina.
// Sem animação no item ativo: navegação é usada dezenas de vezes por dia.
const groups = [
  { label: null, items: [
    { href: "/", label: "Visão geral", icon: LayoutDashboard },
    { href: "/transactions", label: "Transações", icon: ArrowLeftRight },
    { href: "/recurring", label: "Recorrentes", icon: Repeat },
    { href: "/cashflow", label: "Fluxo de caixa", icon: TrendingUp },
  ] },
  { label: "Contas", items: [
    { href: "/accounts", label: "Contas", icon: Wallet },
    { href: "/bills", label: "Faturas", icon: Receipt },
    { href: "/debts", label: "Dívidas", icon: HandCoins },
  ] },
  { label: "Planejar", items: [
    { href: "/categories", label: "Categorias", icon: Tags },
    { href: "/goals", label: "Metas", icon: Target },
    { href: "/projection", label: "Projeção", icon: LineChart },
    { href: "/portfolio", label: "Patrimônio", icon: PiggyBank },
  ] },
];

export function Sidebar() {
  const pathname = usePathname();
  const { mobileNavOpen, setMobileNav } = useUI();
  return (
    <>
      {mobileNavOpen && <div className="fixed inset-0 bg-black/40 z-30 md:hidden" onClick={() => setMobileNav(false)} />}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-[232px] flex flex-col bg-[var(--bg)] border-r",
          "transition-transform duration-300 [transition-timing-function:var(--ease-drawer)]",
          mobileNavOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        )}
      >
        <div className="h-[84px] flex items-center px-6">
          <Link href="/" className="leading-none" onClick={() => setMobileNav(false)}>
            <div className="serif italic text-[30px]">Lumina</div>
            <div className="text-[10px] uppercase tracking-[0.22em] text-muted mt-1.5">Livro-caixa</div>
          </Link>
          <button className="ml-auto md:hidden text-muted grid place-items-center h-11 w-11 -mr-2 rounded-xl" aria-label="Fechar menu" onClick={() => setMobileNav(false)}><X size={18} /></button>
        </div>

        <nav className="flex-1 px-3 pb-2 overflow-y-auto" aria-label="Principal">
          {groups.map((g, gi) => (
            <div key={gi}>
              {g.label && <p className="eyebrow text-[10px] tracking-[0.18em] opacity-75 mt-5 mb-1.5 ml-3.5">{g.label}</p>}
              {g.items.map(({ href, label, icon: Icon }) => {
                const active = pathname === href;
                return (
                  <Link key={href} href={href} onClick={() => setMobileNav(false)} aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex items-center gap-3 pl-3.5 pr-2.5 py-2 rounded-lg text-sm",
                      active ? "text-[var(--text)] font-semibold" : "text-muted hover:text-[var(--text)] hover:bg-[var(--card-2)]"
                    )}>
                    {active && <span aria-hidden className="absolute left-0 top-2 bottom-2 w-[2px] rounded-full bg-[var(--accent-fill)]" />}
                    <Icon size={17} strokeWidth={1.75} className={cn("shrink-0", active ? "text-tang" : "opacity-80")} />
                    {label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-3 border-t space-y-0.5">
          <Link href="/profile" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-[var(--card-2)]">
            <div className="h-8 w-8 shrink-0 rounded-full grid place-items-center serif italic text-base bg-[var(--text)] text-[var(--bg)]">F</div>
            <div className="text-sm leading-tight">
              <div className="font-medium">Felipe</div>
              <div className="text-muted text-xs">Plano Premium</div>
            </div>
          </Link>
          <form action="/auth/signout" method="post">
            <button type="submit" className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-muted hover:text-danger hover:bg-[var(--card-2)]">
              <LogOut size={17} strokeWidth={1.75} /> Sair
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}
