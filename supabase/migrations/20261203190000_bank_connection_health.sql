alter table public.bank_connections add column if not exists item_status text, add column if not exists sync_error text, add column if not exists status_checked_at timestamptz;
