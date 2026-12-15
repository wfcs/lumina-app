-- Status do lançamento no Open Finance (PENDING | POSTED). Pendentes de conta corrente
-- são parcelas agendadas que o banco ainda não debitou e que ele substitui a cada
-- desconto parcial: não entram nas saídas realizadas. Nulo = legado / fonte sem status.
alter table public.transactions add column if not exists status text;
