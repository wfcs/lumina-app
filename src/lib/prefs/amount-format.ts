"use client";
import { useEffect } from "react";
import { useUI } from "@/lib/store";
import { AMOUNT_FORMATS, type AmountFormat } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";

const KEY = "lumina-amount-format";
const valid = (v: unknown): v is AmountFormat => AMOUNT_FORMATS.includes(v as AmountFormat);

/** Carrega a preferência: localStorage na hora (sem piscar) e depois confirma no banco (vale entre aparelhos). */
export function useLoadAmountFormat() {
  const set = useUI((s) => s.setAmountFormat);
  useEffect(() => {
    const local = window.localStorage.getItem(KEY);
    if (valid(local)) set(local);
    createClient().from("user_settings").select("amount_format").maybeSingle()
      .then(({ data, error }) => {
        // Sem a migração aplicada a coluna não existe: fica só o localStorage.
        if (error || !data || !valid(data.amount_format)) return;
        window.localStorage.setItem(KEY, data.amount_format);
        set(data.amount_format);
      });
  }, [set]);
}

/** Troca a preferência: aplica já, guarda no aparelho e no banco. */
export async function saveAmountFormat(f: AmountFormat): Promise<{ error?: string }> {
  useUI.getState().setAmountFormat(f);
  window.localStorage.setItem(KEY, f);
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Não autenticado." };
  const { error } = await supabase.from("user_settings").upsert({ user_id: user.id, amount_format: f }, { onConflict: "user_id" });
  return error ? { error: "Salvo neste aparelho. Para valer em todos, aplique a migração 20261129120000." } : {};
}
