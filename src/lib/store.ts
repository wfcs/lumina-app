"use client";
import { create } from "zustand";
import type { AmountFormat } from "./format";

interface UIState {
  hideValues: boolean;
  toggleHideValues: () => void;
  mobileNavOpen: boolean;
  setMobileNav: (v: boolean) => void;
  /** exibição de valores (Perfil → Preferências); carregada do localStorage/banco no AuthShell */
  amountFormat: AmountFormat;
  setAmountFormat: (f: AmountFormat) => void;
}

export const useUI = create<UIState>((set) => ({
  hideValues: false,
  toggleHideValues: () => set((s) => ({ hideValues: !s.hideValues })),
  mobileNavOpen: false,
  setMobileNav: (v) => set({ mobileNavOpen: v }),
  amountFormat: "full",
  setAmountFormat: (f) => set({ amountFormat: f }),
}));
