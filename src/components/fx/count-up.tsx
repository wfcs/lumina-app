// Antes: o valor "contava" de 0 até o número a cada abertura/troca de mês. Removido no redesign:
// dado financeiro deve ser legível de imediato. A troca de mês usa a transição .swap (globals.css).
export function CountUp({ to, format, className }: {
  to: number; format: (v: number) => string; duration?: number; className?: string;
}) {
  return <span className={className}>{format(to)}</span>;
}
