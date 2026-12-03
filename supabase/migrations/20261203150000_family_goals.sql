-- Metas e sonhos da família + meta da reserva de emergência.
create table if not exists public.family_goals (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  kind text not null default 'goal' check (kind in ('goal','reserve')),
  name text not null,
  target_amount numeric(14,2),
  target_date date,
  saved_amount numeric(14,2) not null default 0,
  months_target int,
  created_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists family_goals_family_idx on public.family_goals (family_id, kind);
create index if not exists family_goals_created_by_idx on public.family_goals (created_by);
alter table public.family_goals enable row level security;
revoke all on public.family_goals from anon;
create policy "members read goals" on public.family_goals for select to authenticated using (public.is_family_member(family_id));
create policy "members insert goals" on public.family_goals for insert to authenticated with check (public.is_family_member(family_id));
create policy "members update goals" on public.family_goals for update to authenticated using (public.is_family_member(family_id)) with check (public.is_family_member(family_id));
create policy "members delete goals" on public.family_goals for delete to authenticated using (public.is_family_member(family_id));
