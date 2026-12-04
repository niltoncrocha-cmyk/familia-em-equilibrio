create table if not exists public.recurring_dismissals(
  family_id uuid not null references public.families(id) on delete cascade,
  rkey text not null,
  name text,
  created_by uuid,
  created_at timestamptz not null default now(),
  primary key (family_id, rkey)
);
alter table public.recurring_dismissals enable row level security;
create policy rd_select on public.recurring_dismissals for select using (public.is_family_member(family_id));
create policy rd_insert on public.recurring_dismissals for insert with check (public.is_family_member(family_id));
create policy rd_delete on public.recurring_dismissals for delete using (public.is_family_member(family_id));
revoke all on public.recurring_dismissals from anon;
