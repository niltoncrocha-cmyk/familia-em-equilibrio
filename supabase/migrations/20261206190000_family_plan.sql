-- Plano de ajuste (renda, rendimento, reserva, viagem). Aplicada via MCP.
create table if not exists public.family_plan(family_id uuid primary key references public.families(id) on delete cascade, data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now());
alter table public.family_plan enable row level security;
create policy family_plan_s on public.family_plan for select using (public.is_family_member(family_id));
create policy family_plan_i on public.family_plan for insert with check (public.is_family_member(family_id));
create policy family_plan_u on public.family_plan for update using (public.is_family_member(family_id)) with check (public.is_family_member(family_id));
create policy family_plan_d on public.family_plan for delete using (public.is_family_member(family_id));
