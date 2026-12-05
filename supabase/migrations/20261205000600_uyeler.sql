-- Team members page: one overwritten timestamp per user (no history kept).
alter table public.profiles add column last_seen_at timestamptz;

-- Members with sign-in times. auth.users is not readable by the site, so a
-- definer function hands out only these columns.
create function public.team_members()
returns table (
  id uuid, username text, full_name text, created_at timestamptz,
  last_sign_in_at timestamptz, last_seen_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.username, p.full_name, p.created_at, u.last_sign_in_at, p.last_seen_at
  from profiles p join auth.users u on u.id = p.id
  where auth.uid() is not null
  order by p.username;
$$;

revoke execute on function public.team_members() from public, anon;
grant execute on function public.team_members() to authenticated, service_role;
