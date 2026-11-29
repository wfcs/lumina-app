-- Preferência de exibição de valores + dados para regras de categorização.
-- Idempotente (pode rodar mais de uma vez).

-- 1. Exibição de valores: completo (R$ 41.921,97), "mil" (R$ 41,9 mil) ou "k" (R$ 41,9K)
alter table public.user_settings add column if not exists amount_format text not null default 'full';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'user_settings_amount_format_chk') then
    alter table public.user_settings add constraint user_settings_amount_format_chk
      check (amount_format in ('full', 'mil', 'k'));
  end if;
end $$;

-- 2. Recebedor/pagador da transação (Pix/TED), gravado pelo sync a partir do paymentData.
--    Documento só mascarado (R-SEG-02): ex. •••.456.789-••
alter table public.transactions add column if not exists counterparty_name text;
alter table public.transactions add column if not exists counterparty_doc_masked text;

-- 3. Marca de quem definiu a categoria: 'user' (manual), 'rule' (regra) ou null (automático).
--    Regras nunca sobrescrevem 'user' sem pedido explícito.
alter table public.transactions add column if not exists category_source text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'transactions_category_source_chk') then
    alter table public.transactions add constraint transactions_category_source_chk
      check (category_source is null or category_source in ('user', 'rule', 'auto'));
  end if;
end $$;
