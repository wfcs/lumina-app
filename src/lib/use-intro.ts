"use client";
// Entrada coreografada só na 1ª visita de cada tela na sessão (Emil Kowalski: o que se vê
// muitas vezes ao dia não anima). Depois disso, a tela simplesmente está lá.
import { useEffect, useState } from "react";

export function useIntro(key: string): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const k = `lumina-intro:${key}`;
    try {
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, "1");
    } catch { /* sem storage: sem animação */ return; }
    setOn(true);
  }, [key]);
  return on;
}
