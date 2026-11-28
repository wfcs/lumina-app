-- Parcela conforme o contrato (CCB). O Open Finance manda a parcela zerada; o app estimava
-- pela tabela Price. Este campo é preenchido a partir do contrato e o sync não o sobrescreve
-- (o upsert do sync só envia os campos que vêm do banco).
alter table public.debts add column if not exists contract_installment numeric(14, 2);
comment on column public.debts.contract_installment is 'Parcela do contrato (CCB); quando preenchida, vence a estimativa Price.';
