alter table public.transactions add column if not exists is_extraordinary boolean not null default false;
