-- Sincronização do Open Finance de hora em hora (Supabase Cron).
-- O plano grátis da Vercel só agenda 1x/dia; aqui o próprio banco chama a rota a cada hora cheia.
-- A senha (CRON_SECRET) fica no Vault com o nome 'cron_secret' — nunca escrita neste arquivo.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Recria o job se já existir (idempotente).
select cron.unschedule(jobid) from cron.job where jobname = 'lumina-openfinance-sync';

select cron.schedule(
  'lumina-openfinance-sync',
  '0 * * * *',
  $job$
  select net.http_get(
    url := 'https://lumina-app-chi-olive.vercel.app/api/cron/sync',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || coalesce(
        (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret' limit 1), ''
      )
    ),
    timeout_milliseconds := 60000
  );
  $job$
);
