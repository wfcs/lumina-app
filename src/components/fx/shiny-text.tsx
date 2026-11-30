// Antes: brilho infinito atravessando o texto. Removido no redesign (decoração repetida sem propósito).
// Mantido como passagem para não quebrar quem importa.
export function ShinyText({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <span className={className}>{children}</span>;
}
