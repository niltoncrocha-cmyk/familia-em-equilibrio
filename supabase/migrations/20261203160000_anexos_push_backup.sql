-- Comprovantes anexados aos lançamentos, assinaturas de aviso no celular e pasta de backups.
insert into storage.buckets (id, name, public, file_size_limit) values ('comprovantes','comprovantes',false,10485760) on conflict (id) do nothing;
insert into storage.buckets (id, name, public, file_size_limit) values ('backups','backups',false,52428800) on conflict (id) do nothing;
create table if not exists public.transaction_files (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  path text not null,
  name text,
  created_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists transaction_files_tx_idx on public.transaction_files (transaction_id);
create index if not exists transaction_files_family_idx on public.transaction_files (family_id);
create index if not exists transaction_files_created_by_idx on public.transaction_files (created_by);
alter table public.transaction_files enable row level security;
revoke all on public.transaction_files from anon;
create policy "members read files" on public.transaction_files for select to authenticated using (public.is_family_member(family_id));
create policy "members add files" on public.transaction_files for insert to authenticated with check (public.is_family_member(family_id));
create policy "members delete files" on public.transaction_files for delete to authenticated using (public.is_family_member(family_id));
create policy "family reads comprovantes" on storage.objects for select to authenticated using (bucket_id='comprovantes' and public.is_family_member(((storage.foldername(name))[1])::uuid));
create policy "family uploads comprovantes" on storage.objects for insert to authenticated with check (bucket_id='comprovantes' and public.is_family_member(((storage.foldername(name))[1])::uuid));
create policy "family deletes comprovantes" on storage.objects for delete to authenticated using (bucket_id='comprovantes' and public.is_family_member(((storage.foldername(name))[1])::uuid));
create policy "family reads backups" on storage.objects for select to authenticated using (bucket_id='backups' and public.is_family_member(((storage.foldername(name))[1])::uuid));
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_family_idx on public.push_subscriptions (family_id);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon;
create policy "own push read" on public.push_subscriptions for select to authenticated using (user_id=(select auth.uid()));
create policy "own push insert" on public.push_subscriptions for insert to authenticated with check (user_id=(select auth.uid()) and public.is_family_member(family_id));
create policy "own push delete" on public.push_subscriptions for delete to authenticated using (user_id=(select auth.uid()));
-- A chave privada VAPID fica em public.app_secrets (name = 'vapid_private'), fora do código.
