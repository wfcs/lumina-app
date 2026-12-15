// Transferência entre as suas próprias contas (ex.: Nubank → Itaú) só muda o dinheiro de lugar:
// não é receita nem despesa. Contar os dois lados infla entradas e saídas pelo mesmo valor.
// Regra: vale a categoria escolhida pelo usuário ("Entre contas"); sem categoria do usuário,
// vale a marcação do banco ("Same person transfer" / "Transferência mesma pessoa").
// Pagamento de fatura de cartão conectado também é interno, nos dois lados: as compras do
// cartão já entram como saída; o débito da fatura na conta repetiria o gasto e o "Pagamento
// recebido" no cartão virava renda. Vai pela descrição (não pela categoria "Fatura Cartão",
// que também guarda boletos de cartões não conectados — esses são despesa real).
import { categoryPtBr } from "./categories-ptbr";
import { normalize } from "./rules";

type Cat = { id: string; name: string };
type Tx = { category: string | null; category_id: string | null; description?: string | null; amount?: number };

const INTERNAL = "entre contas";
const CARD_PAYMENT = new Set(["credit card payment", "pagamento de cartao de credito"]);

/** Fatura de cartão conectado: débito na conta ou crédito no cartão. */
export function isCardBillPayment(t: Tx): boolean {
  const d = normalize(t.description ?? "");
  const amount = t.amount ?? 0;
  if (amount < 0) return d.startsWith("pagamento de fatura") || d.startsWith("fatura paga itau");
  if (amount > 0) return d.startsWith("pagamento recebido") && CARD_PAYMENT.has(normalize(t.category ?? ""));
  return false;
}

export function makeIsInternal(cats: Cat[]) {
  const ids = new Set(cats.filter((c) => normalize(c.name) === INTERNAL).map((c) => c.id));
  return (t: Tx): boolean =>
    isCardBillPayment(t) ||
    (t.category_id ? ids.has(t.category_id) : normalize(categoryPtBr(t.category)) === INTERNAL);
}

/** Só o que conta como entrada/saída de verdade. */
export function countable<T extends Tx>(txs: T[], isInternal: (t: Tx) => boolean): T[] {
  return txs.filter((t) => !isInternal(t));
}
