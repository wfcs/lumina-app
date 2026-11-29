"use client";
// Painel "Criar regra?" que aparece depois de trocar a categoria de uma transação.
// A regra é escrita como frase: "Sempre que <método> for para <pessoa> → <categoria>".
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Money } from "@/components/ui/money";
import type { UserCategory } from "@/lib/data";
import { RULE_METHODS, buildRule, counterpartyOf, previewRule, type RuleMethod, type RuleTx } from "@/lib/rules";
import { createRule } from "./actions";

export interface RuleSeed { tx: RuleTx; categoryId: string }

const slot = "rounded-t-lg rounded-b-sm border-0 border-b-[3px] border-[var(--accent-fill)] bg-[color-mix(in_srgb,var(--accent-fill)_12%,transparent)] px-2 font-bold text-[var(--text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-fill)]";

function guessMethod(t: RuleTx): RuleMethod {
  if (/\bpix\b/i.test(t.description ?? "")) return t.amount < 0 ? "pix_out" : "pix_in";
  return t.amount < 0 ? "out" : "any";
}

export function RulePanel({ seed, allTxs, categories, onClose, onCreated }: {
  seed: RuleSeed; allTxs: RuleTx[]; categories: UserCategory[];
  onClose: () => void; onCreated: (msg: string) => void;
}) {
  const [method, setMethod] = useState<RuleMethod>(guessMethod(seed.tx));
  const [who, setWho] = useState(counterpartyOf(seed.tx));
  const [categoryId, setCategoryId] = useState(seed.categoryId);
  const [applyPast, setApplyPast] = useState(true);
  const [overwrite, setOverwrite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const preview = useMemo(() => previewRule(buildRule({ method, who, categoryId }), allTxs), [method, who, categoryId, allTxs]);
  const parents = categories.filter((c) => !c.parent_id);
  // Portal no <body>: ancestrais com transform (animações) quebram o position: fixed.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  async function save() {
    setBusy(true); setErr(null);
    try {
      const r = await createRule({ method, who, categoryId, applyPast, overwriteManual: overwrite });
      if (r.error) { setErr(r.error); return; }
      onCreated(`Regra criada${r.applied ? ` · ${r.applied} transação(ões) recategorizada(s)` : ""}`);
    } finally { setBusy(false); }
  }

  if (!mounted) return null;
  return createPortal(
    <div role="dialog" aria-labelledby="rule-title" className="!fixed inset-x-0 bottom-6 z-50 mx-auto w-[min(780px,calc(100%-2rem))] card p-5 animate-fade-up shadow-2xl">
      <div className="flex items-center justify-between">
        <h3 id="rule-title" className="text-[11px] font-semibold text-muted uppercase tracking-[0.14em]">Categoria alterada · criar regra?</h3>
        <button onClick={onClose} aria-label="Fechar" className="p-1 rounded-lg hover:bg-[var(--card-2)]"><X size={16} /></button>
      </div>

      <p className="font-display text-lg sm:text-xl leading-[2.1] mt-2">
        Sempre que{" "}
        <select aria-label="Tipo de transação" value={method} onChange={(e) => setMethod(e.target.value as RuleMethod)} className={`${slot} appearance-none cursor-pointer`}>
          {RULE_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
        </select>{" "}
        for {method === "pix_in" ? "de" : "para"}{" "}
        <input aria-label="Pessoa ou estabelecimento" value={who} onChange={(e) => setWho(e.target.value)} size={Math.max(6, Math.min(28, who.length))} className={slot} />{" "}
        → categorizar como{" "}
        <select aria-label="Categoria" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={`${slot} appearance-none cursor-pointer`}>
          {parents.map((p) => (
            <optgroup key={p.id} label={p.name}>
              <option value={p.id}>{p.name}</option>
              {categories.filter((c) => c.parent_id === p.id).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
            </optgroup>
          ))}
        </select>
      </p>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm mt-2">
        <span><b>{preview.total} transação(ões)</b> casam {preview.total > 0 && <>(<Money value={preview.sum} />)</>}</span>
        {preview.uncategorized + preview.manual > 0 ? (
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={applyPast} onChange={(e) => setApplyPast(e.target.checked)} />
            aplicar às {preview.uncategorized} sem categoria
          </label>
        ) : <span className="text-muted">vale para as próximas que chegarem</span>}
        {preview.manual > 0 && (
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={overwrite} disabled={!applyPast} onChange={(e) => setOverwrite(e.target.checked)} />
            sobrescrever {preview.manual} que você categorizou à mão
          </label>
        )}
      </div>
      {err && <p className="text-xs text-danger mt-2">{err}</p>}

      <div className="flex justify-end gap-2 mt-4">
        <button onClick={onClose} className="h-9 px-4 rounded-xl border border-[var(--border)] text-sm font-semibold">Só desta vez</button>
        <button onClick={save} disabled={busy || !who.trim()} className="h-9 px-4 rounded-xl bg-[var(--accent-fill)] text-[var(--on-accent)] text-sm font-bold disabled:opacity-50">
          {busy ? "Criando…" : "Criar regra"}
        </button>
      </div>
    </div>,
    document.body,
  );
}

/** Aviso curto no canto (também via portal, pelo mesmo motivo do painel). */
export function Toast({ msg }: { msg: string }) {
  return createPortal(
    <div role="status" className="fixed top-20 right-6 z-50 rounded-xl bg-[var(--accent)] px-4 py-3 text-sm font-bold text-[var(--bg)] shadow-lg animate-fade-up">{msg}</div>,
    document.body,
  );
}
