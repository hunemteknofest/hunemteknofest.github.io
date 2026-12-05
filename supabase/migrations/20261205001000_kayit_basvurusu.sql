-- Sign-up requests: anyone can apply from the login page; a team member
-- approves (the account is created then) or rejects. Open sign-up in Auth
-- stays off: nobody gets in before approval.
create table public.signup_requests (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  full_name text not null,
  password_hash text not null,  -- bcrypt, never readable by the site
  created_at timestamptz not null default now()
);

alter table public.signup_requests enable row level security;
create policy "members read requests" on public.signup_requests
  for select to authenticated using (true);
-- Column grant: the hash stays hidden even from members
grant select (id, username, full_name, created_at) on public.signup_requests to authenticated;
grant all on public.signup_requests to service_role;
alter publication supabase_realtime add table public.signup_requests;

-- Called from the login page without an account
create function public.request_signup(p_username text, p_full_name text, p_password text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  n text := lower(trim(p_username));
  f text := trim(p_full_name);
begin
  if n !~ '^[a-z0-9._-]{3,30}$' then
    raise exception 'Kullanıcı adı 3-30 karakter olmalı; yalnız İngilizce harf, rakam, nokta, alt çizgi ve tire.';
  end if;
  if length(f) < 2 or length(f) > 60 then
    raise exception 'Adını ve soyadını yaz.';
  end if;
  if length(p_password) < 6 or length(p_password) > 72 then
    raise exception 'Şifre en az 6 karakter olmalı.';
  end if;
  if exists (select 1 from profiles where username = n)
     or exists (select 1 from auth.users where email = n || '@gorev.local') then
    raise exception 'Bu kullanıcı adı alınmış.';
  end if;
  if exists (select 1 from signup_requests where username = n) then
    raise exception 'Bu kullanıcı adıyla bekleyen bir başvuru var.';
  end if;
  -- Guard against a flood from the open form
  if (select count(*) from signup_requests) >= 30 then
    raise exception 'Şu an çok fazla bekleyen başvuru var, daha sonra dene.';
  end if;
  insert into signup_requests (username, full_name, password_hash)
  values (n, f, extensions.crypt(p_password, extensions.gen_salt('bf', 10)));
end;
$$;

-- Lets the login page say "still waiting" instead of "wrong password"
create function public.signup_pending(p_username text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from signup_requests where username = lower(trim(p_username)));
$$;

-- Approve: create the account with the password the person chose, the way
-- Auth itself stores it; the profile trigger then makes the profile.
create function public.approve_signup(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r signup_requests;
  uid uuid := gen_random_uuid();
  mail text;
begin
  if auth.uid() is null then
    raise exception 'Giriş yapılmamış.';
  end if;
  select * into r from signup_requests where id = p_id for update;
  if not found then
    raise exception 'Başvuru bulunamadı (başka biri işlemiş olabilir).';
  end if;
  mail := r.username || '@gorev.local';
  if exists (select 1 from auth.users where email = mail) then
    raise exception 'Bu kullanıcı adı bu arada alınmış.';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', mail,
    r.password_hash, now(),
    '{"provider": "email", "providers": ["email"]}',
    jsonb_build_object('full_name', r.full_name), now(), now(),
    '', '', '', ''
  );
  insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
  values (
    uid::text, uid,
    jsonb_build_object('sub', uid::text, 'email', mail, 'email_verified', false, 'phone_verified', false),
    'email', now(), now()
  );
  delete from signup_requests where id = p_id;
end;
$$;

create function public.reject_signup(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Giriş yapılmamış.';
  end if;
  delete from signup_requests where id = p_id;
end;
$$;

revoke execute on function public.request_signup(text, text, text), public.signup_pending(text),
  public.approve_signup(uuid), public.reject_signup(uuid) from public;
grant execute on function public.request_signup(text, text, text), public.signup_pending(text)
  to anon, authenticated;
grant execute on function public.approve_signup(uuid), public.reject_signup(uuid) to authenticated;
