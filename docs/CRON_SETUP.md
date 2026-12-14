# Sincronização automática do Open Finance

O endpoint `GET /api/cron/sync` sincroniza o Open Finance (Banco MCP) de quem tem
conexão e, em seguida, aplica a autocategorização. Protegido por `CRON_SECRET`
(`Authorization: Bearer <CRON_SECRET>` ou `?secret=`).

## Em uso

| Agendador | Frequência | Papel |
|---|---|---|
| **Supabase Cron** (`pg_cron` + `pg_net`), job `lumina-openfinance-sync` | **toda hora cheia** (`0 * * * *`, UTC) | principal |
| Vercel Cron (`vercel.json`) | 1x/dia, 10:30 UTC (07h30 de Brasília) | reserva, limite do plano Hobby |

O botão ↻ do app continua sincronizando na hora.

Migração: `supabase/migrations/20261214120000_cron_sync_horario.sql`.

## Variáveis necessárias (Vercel → Settings → Environment Variables, Production)

- `SUPABASE_SERVICE_ROLE_KEY` — o cron não tem sessão de usuário; sem ela a rota falha com
  `supabaseKey is required`.
- `CRON_SECRET` — senha da rota. Sem ela, qualquer um pode disparar a sincronização.
- `BANCOMCP_API_KEY` (e `BANCOMCP_BASE_URL`, se diferente do padrão).

Depois de cadastrar/alterar variáveis, faça **Redeploy** para valerem.

## Senha no Supabase (Vault)

O job lê a senha do Vault — ela nunca fica escrita no job. No Supabase:
**Project Settings → Vault → Add new secret**, nome `cron_secret`, valor = o mesmo `CRON_SECRET`
da Vercel. Ou pelo SQL Editor:

```sql
select vault.create_secret('<valor do CRON_SECRET>', 'cron_secret');
```

## Conferir

```sql
-- o job
select jobname, schedule, active from cron.job;
-- últimas execuções do job
select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;
-- resposta HTTP da rota (200 = ok; 401 = senha errada/ausente; 500 = ver logs da Vercel)
select status_code, left(content, 300), created from net._http_response order by created desc limit 5;
-- dados chegando
select institution_name, last_sync_at from connections order by last_sync_at desc;
```

## Pausar ou trocar a frequência

```sql
select cron.unschedule('lumina-openfinance-sync');                         -- pausar
select cron.alter_job((select jobid from cron.job where jobname = 'lumina-openfinance-sync'),
                      schedule := '0 */3 * * *');                           -- a cada 3 h
```

## Observações
- O Open Finance é single-tenant (Banco MCP): o cron atualiza a conexão do fundador.
- Rate limit do Banco MCP: 2 req/s; uma chamada por hora com 2 bancos fica muito abaixo.
- Se o banco não tiver dado novo, a chamada traz zero transações — não é erro.
