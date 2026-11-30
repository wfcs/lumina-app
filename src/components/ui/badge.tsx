import { cn } from "@/lib/utils";

const tones: Record<string, string> = {
  positive: "text-positive border-positive/30",
  danger: "text-danger border-danger/30",
  warn: "text-warn border-warn/30",
  brand: "text-[var(--accent)] border-[var(--accent)]/35",
  neutral: "text-muted border-[var(--rule-strong)]",
};

/** Etiqueta de traço fino (sem fundo colorido): a cor vai só no texto e na borda. */
export function Badge({ tone = "neutral", children, className }: { tone?: keyof typeof tones; children: React.ReactNode; className?: string }) {
  return <span className={cn("num inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border", tones[tone], className)}>{children}</span>;
}
