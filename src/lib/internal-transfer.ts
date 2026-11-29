// Transferência entre as suas próprias contas (ex.: Nubank → Itaú) só muda o dinheiro de lugar:
// não é receita nem despesa. Contar os dois lados infla entradas e saídas pelo mesmo valor.
// Regra: vale a categoria escolhida pelo usuário ("Entre contas"); sem categoria do usuário,
// vale a marcação do banco ("Same person transfer" / "Transferência mesma pessoa").
import { categoryPtBr } from "./categories-ptbr";
import { normalize } from "./rules";

type Cat = { id: string; name: string };
type Tx = { category: string | null; category_id: string | null };

const INTERNAL = "entre contas";

export function makeIsInternal(cats: Cat[]) {
  const ids = new Set(cats.filter((c) => normalize(c.name) === INTERNAL).map((c) => c.id));
  return (t: Tx): boolean =>
    t.category_id ? ids.has(t.category_id) : normalize(categoryPtBr(t.category)) === INTERNAL;
}

/** Só o que conta como entrada/saída de verdade. */
export function countable<T extends Tx>(txs: T[], isInternal: (t: Tx) => boolean): T[] {
  return txs.filter((t) => !isInternal(t));
}
