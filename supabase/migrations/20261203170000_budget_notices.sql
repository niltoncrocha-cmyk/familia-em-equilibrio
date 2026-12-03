create table if not exists public.budget_notices(
  budget_id uuid not null references public.budgets(id) on delete cascade,
  month date not null,
  level int not null,
  created_at timestamptz not null default now(),
  primary key (budget_id, month, level)
);
alter table public.budget_notices enable row level security;
