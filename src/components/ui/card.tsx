import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

/** Folha com régua fina. Sem animação de entrada: a tela não "se reapresenta" a cada navegação. */
export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("card p-5", className)}>{children}</div>;
}

/** Título de seção: selo com o ícone + título em serifa. */
export function CardTitle({ children, action, icon: Icon }: { children: React.ReactNode; action?: React.ReactNode; icon?: LucideIcon }) {
  return (
    <div className="flex items-center gap-2.5 mb-4 min-h-[30px]">
      {Icon && (
        <span className="grid place-items-center h-[30px] w-[30px] shrink-0 rounded-lg border border-[var(--rule-strong)] text-tang">
          <Icon size={15} strokeWidth={1.75} />
        </span>
      )}
      <h3 className="serif text-[22px] leading-none">{children}</h3>
      {action && <div className="ml-auto">{action}</div>}
    </div>
  );
}

/** Seção sem caixa: só espaço e régua. Usar no lugar de Card quando não há ação nem agrupamento clicável. */
export function Section({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={cn("pt-8 pb-2", className)}>{children}</section>;
}
