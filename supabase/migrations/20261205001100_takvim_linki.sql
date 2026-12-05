-- Calendar feed: each member gets a secret link that Google/Apple Calendar
-- subscribes to. Calendar apps cannot log in, so the random token is the key.
-- Only the edge function (service role) reads the feed.
create table public.calendar_feeds (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);
alter table public.calendar_feeds enable row level security;  -- no policies: functions only
grant all on public.calendar_feeds to service_role;

-- The caller's token, made on first use; p_reset gives a new one (old link dies)
create function public.my_calendar_token(p_reset boolean default false)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  t uuid;
begin
  if auth.uid() is null then
    raise exception 'Giriş yapılmamış.';
  end if;
  if p_reset then
    delete from calendar_feeds where user_id = auth.uid();
  end if;
  insert into calendar_feeds (user_id) values (auth.uid()) on conflict do nothing;
  select token into t from calendar_feeds where user_id = auth.uid();
  return t;
end;
$$;

-- Tasks for a feed: the owner's own (p_mine) or all non-archived. Null when
-- the token is unknown.
create function public.calendar_feed(p_token uuid, p_mine boolean)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case when f.user_id is null then null else coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', t.id, 'title', t.title, 'description', t.description, 'board_id', t.board_id,
      'due_date', t.due_date, 'completed_at', t.completed_at,
      'space', s.name, 'board', b.name, 'status', st.name, 'category', st.category,
      'people', (select string_agg(coalesce(p.full_name, p.username), ', ')
                 from task_assignees a join profiles p on p.id = a.profile_id where a.task_id = t.id),
      'dates', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'label', d.label, 'date', d.date))
                         from task_dates d where d.task_id = t.id), '[]')
    ))
    from tasks t
    join boards b on b.id = t.board_id
    join spaces s on s.id = b.space_id
    join statuses st on st.id = t.status_id
    where t.archived_at is null
      and (not p_mine or exists (select 1 from task_assignees a where a.task_id = t.id and a.profile_id = f.user_id))
  ), '[]') end
  from (select (select user_id from calendar_feeds where token = p_token) as user_id) f;
$$;

revoke execute on function public.my_calendar_token(boolean), public.calendar_feed(uuid, boolean) from public, anon, authenticated;
grant execute on function public.my_calendar_token(boolean) to authenticated;
grant execute on function public.calendar_feed(uuid, boolean) to service_role;
