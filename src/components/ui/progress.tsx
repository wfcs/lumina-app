import { cn } from "@/lib/utils";

/** Régua de progresso: tinta até 70%, tangerina até 100%, vermelho acima. Cresce uma vez ao montar. */
export function Progress({ value, max = 100, className }: { value: number; max?: number; className?: string }) {
  const pct = Math.min(100, (value / max) * 100);
  const color = pct < 70 ? "var(--text)" : pct <= 100 ? "var(--accent-fill)" : "var(--danger)";
  return (
    <div className={cn("h-[3px] w-full rounded-full bg-[var(--border)] overflow-hidden", className)}>
      <div className="h-full rounded-full grow-once" style={{ width: `${Math.min(100, pct)}%`, background: color }} />
    </div>
  );
}
