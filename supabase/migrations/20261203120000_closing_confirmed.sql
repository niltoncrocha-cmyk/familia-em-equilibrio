alter table public.financial_accounts add column if not exists closing_confirmed boolean not null default false;
