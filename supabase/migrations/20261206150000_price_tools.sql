-- Aba Preços: nomes de produtos juntados, grupos de itens aprendidos e lista de compras.
create table if not exists public.product_aliases(family_id uuid not null references public.families(id) on delete cascade, alias_key text not null, target_key text not null, target_name text, primary key(family_id,alias_key));
create table if not exists public.item_groups(family_id uuid not null references public.families(id) on delete cascade, product_key text not null, grp text not null, primary key(family_id,product_key));
create table if not exists public.shopping_list(id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade, product_key text, name text not null, qty int not null default 1, created_at timestamptz not null default now());
alter table public.product_aliases enable row level security;alter table public.item_groups enable row level security;alter table public.shopping_list enable row level security;
do $$ declare t text; begin foreach t in array array['product_aliases','item_groups','shopping_list'] loop
execute format('create policy %I_s on public.%I for select using (public.is_family_member(family_id))',t,t);
execute format('create policy %I_i on public.%I for insert with check (public.is_family_member(family_id))',t,t);
execute format('create policy %I_u on public.%I for update using (public.is_family_member(family_id)) with check (public.is_family_member(family_id))',t,t);
execute format('create policy %I_d on public.%I for delete using (public.is_family_member(family_id))',t,t);
end loop; end $$;
