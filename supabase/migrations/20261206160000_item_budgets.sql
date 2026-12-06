-- Limite mensal por tipo de item (aba Preços). Aplicada via MCP.
create table if not exists public.item_budgets(family_id uuid not null references public.families(id) on delete cascade, grp text not null, amount numeric(12,2) not null, primary key(family_id,grp));
alter table public.item_budgets enable row level security;
create policy item_budgets_s on public.item_budgets for select using (public.is_family_member(family_id));
create policy item_budgets_i on public.item_budgets for insert with check (public.is_family_member(family_id));
create policy item_budgets_u on public.item_budgets for update using (public.is_family_member(family_id)) with check (public.is_family_member(family_id));
create policy item_budgets_d on public.item_budgets for delete using (public.is_family_member(family_id));
