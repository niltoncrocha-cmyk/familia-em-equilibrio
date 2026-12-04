alter table public.transactions add column if not exists installment_number int, add column if not exists installment_total int;
alter table public.bank_import_review add column if not exists installment_number int, add column if not exists installment_total int;
