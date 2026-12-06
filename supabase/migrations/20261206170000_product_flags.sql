-- Produtos marcados como recorrentes / remédio contínuo / "não preciso agora" (lista de compras sugerida). Aplicada via MCP.
create table if not exists public.product_flags(family_id uuid not null references public.families(id) on delete cascade, product_key text not null, flag text not null check (flag in ('recorrente','remedio','nao_preciso')), until date, primary key(family_id,product_key,flag));
alter table public.product_flags enable row level security;
create policy product_flags_s on public.product_flags for select using (public.is_family_member(family_id));
create policy product_flags_i on public.product_flags for insert with check (public.is_family_member(family_id));
create policy product_flags_u on public.product_flags for update using (public.is_family_member(family_id)) with check (public.is_family_member(family_id));
create policy product_flags_d on public.product_flags for delete using (public.is_family_member(family_id));
-- depois: marcação 'revisado' (produto concluído, some da lista de revisão). Aplicada via MCP.
alter table public.product_flags drop constraint if exists product_flags_flag_check;
alter table public.product_flags add constraint product_flags_flag_check check (flag in ('recorrente','remedio','nao_preciso','revisado'));
