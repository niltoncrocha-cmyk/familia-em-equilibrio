-- Foto da nota guardada em bucket privado (pasta = family_id). Aplicada via MCP.
alter table public.shop_receipts add column if not exists photo_paths text[] not null default '{}';
insert into storage.buckets (id, name, public) values ('receipts','receipts', false) on conflict (id) do nothing;
create policy receipts_sel on storage.objects for select to authenticated using (bucket_id='receipts' and public.is_family_member(((storage.foldername(name))[1])::uuid));
create policy receipts_ins on storage.objects for insert to authenticated with check (bucket_id='receipts' and public.is_family_member(((storage.foldername(name))[1])::uuid));
create policy receipts_del on storage.objects for delete to authenticated using (bucket_id='receipts' and public.is_family_member(((storage.foldername(name))[1])::uuid));
-- prazo de guarda da foto; limpeza diária pela função purge-receipt-photos (cron 'limpar-fotos-notas', 07:30 UTC). Aplicada via MCP.
alter table public.shop_receipts add column if not exists photo_expires_on date;
