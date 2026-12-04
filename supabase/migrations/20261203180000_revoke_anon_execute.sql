revoke execute on function public.create_my_family(text,text) from public, anon;
revoke execute on function public.is_family_admin(uuid) from public, anon;
revoke execute on function public.is_family_member(uuid) from public, anon;
grant execute on function public.create_my_family(text,text) to authenticated;
grant execute on function public.is_family_admin(uuid) to authenticated;
grant execute on function public.is_family_member(uuid) to authenticated;
