"use client";
// Lista navegável por teclado (↑/↓ movem o foco entre as linhas).
// A cascata de entrada foi removida no redesign: listas são abertas muitas vezes por dia.
import { Children, cloneElement, isValidElement, useRef } from "react";

export function AnimatedList({ children, className = "", as = "div" }: {
  children: React.ReactNode; className?: string; as?: "div" | "tbody"; stagger?: number;
}) {
  const ref = useRef<HTMLElement>(null);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const items = Array.from(ref.current?.querySelectorAll<HTMLElement>("[data-al-item]") ?? []);
    const i = items.findIndex((el) => el.contains(document.activeElement));
    if (i < 0) return;
    const next = items[e.key === "ArrowDown" ? Math.min(i + 1, items.length - 1) : Math.max(i - 1, 0)];
    e.preventDefault();
    next.focus();
  };
  const Wrap = as as any;
  return (
    <Wrap ref={ref} className={className} onKeyDown={onKey}>
      {Children.toArray(children).map((child) => {
        if (!isValidElement(child)) return child;
        const el = child as React.ReactElement<any>;
        return cloneElement(el, {
          "data-al-item": true, tabIndex: 0,
          className: `${el.props?.className ?? ""} outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60`,
        });
      })}
    </Wrap>
  );
}
