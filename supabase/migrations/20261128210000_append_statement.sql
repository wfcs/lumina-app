-- Importação manual atômica. A função roda com as permissões e RLS do usuário autenticado.
alter table public.accounts add column statement_balance_known boolean not null default true;
alter table public.accounts add column statement_balance_date date;

-- Nos CSV antigos, balance era a soma do arquivo, sem representar um saldo bancário.
update public.accounts
set statement_balance_known = false
where pluggy_account_id = 'manual:' || user_id || ':csv';

create function public.append_statement(
  p_account_key text,
  p_account_name text,
  p_account_type text,
  p_currency text,
  p_balance numeric,
  p_balance_date date,
  p_entries jsonb
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  connection_key text;
  connection_id uuid;
  saved_account_id uuid;
  inserted integer;
begin
  if owner_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_account_key is null or length(p_account_key) not between 1 and 300
     or p_account_name is null or length(p_account_name) not between 1 and 100
     or p_account_type is null or p_account_type not in ('BANK', 'CREDIT')
     or p_currency is null or p_currency !~ '^[A-Z]{3}$'
     or jsonb_typeof(p_entries) is distinct from 'array' then
    raise exception 'Invalid statement' using errcode = '22023';
  end if;
  if jsonb_array_length(p_entries) = 0 then
    raise exception 'Empty statement' using errcode = '22023';
  end if;
  connection_key := 'manual:' || owner_id;

  insert into public.connections (user_id, pluggy_item_id, institution_name, status, last_sync_at)
  values (owner_id, connection_key, 'Importação (OFX/CSV)', 'updated', now())
  on conflict (pluggy_item_id) do update
    set status = excluded.status, last_sync_at = excluded.last_sync_at
    where connections.user_id = owner_id
  returning id into connection_id;
  if connection_id is null then
    raise exception 'Statement connection unavailable' using errcode = '42501';
  end if;

  insert into public.accounts (
    user_id, connection_id, pluggy_account_id, type, subtype, name, balance, currency,
    statement_balance_known, statement_balance_date
  )
  values (
    owner_id, connection_id, connection_key || ':' || p_account_key, p_account_type, 'IMPORT',
    p_account_name, coalesce(p_balance, 0), p_currency, p_balance is not null, p_balance_date
  )
  on conflict (pluggy_account_id) do update
    set type = excluded.type,
        balance = case when excluded.statement_balance_known and (
          accounts.statement_balance_date is null or excluded.statement_balance_date >= accounts.statement_balance_date
        ) then excluded.balance else accounts.balance end,
        statement_balance_known = accounts.statement_balance_known or excluded.statement_balance_known,
        statement_balance_date = greatest(accounts.statement_balance_date, excluded.statement_balance_date)
    where accounts.user_id = owner_id and accounts.connection_id = excluded.connection_id
      and accounts.currency = excluded.currency
  returning id into saved_account_id;
  if saved_account_id is null then
    raise exception 'Statement account unavailable or currency mismatch' using errcode = '22023';
  end if;

  with entries as (
    select *
    from jsonb_to_recordset(p_entries) as e(
      entry_key text, occurrence integer, fitid text, posted_on date, amount numeric, description text
    )
  ), legacy as (
    select t.date, t.amount,
      lower(btrim(regexp_replace(coalesce(t.original_description, t.description), '[[:space:]]+', ' ', 'g'))) as description
    from public.transactions t
    where t.account_id = saved_account_id and t.user_id = owner_id
      and t.date between (select min(posted_on) from entries) and (select max(posted_on) from entries)
      and t.pluggy_transaction_id like connection_key || ':%'
      and t.pluggy_transaction_id not like connection_key || ':v2:%'
  ), legacy_counts as (
    select date, amount, description, count(*) as occurrences
    from legacy
    group by date, amount, description
  )
  insert into public.transactions (
    user_id, account_id, pluggy_transaction_id, description, amount, type, date, currency, source
  )
  select owner_id, saved_account_id,
    connection_key || ':v2:' || saved_account_id || ':' || e.entry_key || ':' || e.occurrence,
    e.description, e.amount, case when e.amount < 0 then 'DEBIT' else 'CREDIT' end, e.posted_on, p_currency, 'import'
  from entries e
  left join legacy_counts l on e.fitid is null and l.date = e.posted_on and l.amount = e.amount
    and l.description = lower(btrim(regexp_replace(e.description, '[[:space:]]+', ' ', 'g')))
  where e.occurrence > coalesce(l.occurrences, 0)
    and (e.fitid is null or not exists (
      select 1 from public.transactions t
      where t.pluggy_transaction_id = connection_key || ':' || e.fitid
        and t.user_id = owner_id and t.account_id = saved_account_id
    ))
  on conflict (pluggy_transaction_id) do nothing;
  get diagnostics inserted = row_count;
  return inserted;
end;
$$;

revoke execute on function public.append_statement(text, text, text, text, numeric, date, jsonb) from public, anon;
grant execute on function public.append_statement(text, text, text, text, numeric, date, jsonb) to authenticated;
