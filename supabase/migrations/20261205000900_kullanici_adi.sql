-- Users change their own username. Login maps "<ad>" to "<ad>@gorev.local",
-- so the auth email and the profile change together, in one transaction.
create function public.change_username(new_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  n text := lower(trim(new_name));
begin
  if me is null then
    raise exception 'Giriş yapılmamış.';
  end if;
  if n !~ '^[a-z0-9._-]{3,30}$' then
    raise exception 'Kullanıcı adı 3-30 karakter olmalı; yalnız İngilizce harf, rakam, nokta, alt çizgi ve tire.';
  end if;
  if exists (select 1 from profiles where username = n and id <> me)
     or exists (select 1 from auth.users where email = n || '@gorev.local' and id <> me) then
    raise exception 'Bu kullanıcı adı başkasında var.';
  end if;

  update auth.users set email = n || '@gorev.local', updated_at = now() where id = me;
  update auth.identities
     set identity_data = identity_data || jsonb_build_object('email', n || '@gorev.local'), updated_at = now()
   where user_id = me and provider = 'email';
  update profiles set username = n where id = me;
end;
$$;

revoke execute on function public.change_username(text) from public, anon;
grant execute on function public.change_username(text) to authenticated;
