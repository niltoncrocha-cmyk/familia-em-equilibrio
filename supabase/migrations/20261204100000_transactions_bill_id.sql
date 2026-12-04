alter table public.transactions add column if not exists bill_id text;
alter table public.bank_import_review add column if not exists bill_id text;
create index if not exists transactions_bill_id_idx on public.transactions (family_id, bill_id) where bill_id is not null;
