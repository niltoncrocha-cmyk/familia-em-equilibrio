-- Aba Preços: junção de nomes de produtos, categoria por item e lista de compras.
create table if not exists public.product_links(family_id uuid not null references public.families(id) on delete cascade, key text not null, canonical_key text not null, primary key(family_id,key));
create table if not exists public.product_categories(family_id uuid not null references public.families(id) on delete cascade, key text not null, category text not null, primary key(family_id,key));
create table if not exists public.shopping_items(id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade, name text not null, key text, done boolean not null default false, created_at timestamptz not null default now());
alter table public.product_links enable row level security;
alter table public.product_categories enable row level security;
alter table public.shopping_items enable row level security;
create policy product_links_all on public.product_links for all to authenticated using (public.is_family_member(family_id)) with check (public.is_family_member(family_id));
create policy product_categories_all on public.product_categories for all to authenticated using (public.is_family_member(family_id)) with check (public.is_family_member(family_id));
create policy shopping_items_all on public.shopping_items for all to authenticated using (public.is_family_member(family_id)) with check (public.is_family_member(family_id));
