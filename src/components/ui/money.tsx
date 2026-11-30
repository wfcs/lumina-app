"use client";
import { useUI } from "@/lib/store";
import { brl, money } from "@/lib/format";
import { cn } from "@/lib/utils";

export function Money({
  value, sign, className, colorize, gradient, glow, countUp,
}: {
  value: number; sign?: boolean; className?: string;
  colorize?: boolean; gradient?: boolean; glow?: boolean;
  /** sem efeito desde o redesign (o valor aparece pronto); mantido por compatibilidade */
  countUp?: boolean;
}) {
  const hide = useUI((s) => s.hideValues);
  const fmt = useUI((s) => s.amountFormat);
  const opts = sign ? { sign: true } : undefined;
  const color = colorize ? (value > 0 ? "text-positive" : value < 0 ? "text-danger" : "") : "";
  return (
    <span title={!hide && fmt !== "full" ? brl(value, opts) : undefined} className={cn("num whitespace-nowrap", gradient && "text-gradient", glow && "glow-num", color, className)}>
      {hide ? "••••" : money(value, fmt, opts)}
    </span>
  );
}
