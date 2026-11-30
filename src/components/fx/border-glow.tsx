// Antes: borda com luz girando sem parar. Removido no redesign; a ação principal se destaca pela cor (tangerina).
export function BorderGlow({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}
