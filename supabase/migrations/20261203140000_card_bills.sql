-- Faturas reais enviadas pelo banco (valor, vencimento e data de fechamento).
create table if not exists public.card_bills (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  account_id uuid not null references public.financial_accounts(id) on delete cascade,
  external_id text not null,
  due_date date not null,
  closing_date date,
  total_amount numeric(14,2) not null,
  minimum_amount numeric(14,2),
  raw jsonb,
  updated_at timestamptz not null default now(),
  unique (family_id, external_id)
);
create index if not exists card_bills_account_idx on public.card_bills (account_id, due_date);
alter table public.card_bills enable row level security;
revoke all on public.card_bills from anon;
create policy "members read card bills" on public.card_bills for select to authenticated using (public.is_family_member(family_id));
create policy "members insert card bills" on public.card_bills for insert to authenticated with check (public.is_family_member(family_id));
create policy "members update card bills" on public.card_bills for update to authenticated using (public.is_family_member(family_id)) with check (public.is_family_member(family_id));
