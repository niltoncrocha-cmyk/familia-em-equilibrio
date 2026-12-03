alter table public.financial_accounts add column if not exists closing_variable boolean not null default false, add column if not exists closing_overrides jsonb not null default '{}'::jsonb;
