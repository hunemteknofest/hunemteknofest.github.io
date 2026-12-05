-- Archive: archived tasks leave the board but stay in the database.
alter table public.tasks add column archived_at timestamptz;
create index on public.tasks (board_id) where archived_at is null;

-- Delete at once on the server, returning a full snapshot so "Geri al" can
-- write the task back. The delete no longer depends on the tab staying open.
create function public.delete_task(task uuid)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  snap jsonb;
begin
  select jsonb_build_object(
    'task',            to_jsonb(t),
    'task_assignees',  coalesce((select jsonb_agg(to_jsonb(a)) from task_assignees a where a.task_id = t.id), '[]'),
    'checklist_items', coalesce((select jsonb_agg(to_jsonb(c)) from checklist_items c where c.task_id = t.id), '[]'),
    'comments',        coalesce((select jsonb_agg(to_jsonb(m)) from comments m where m.task_id = t.id), '[]'),
    'task_dates',      coalesce((select jsonb_agg(to_jsonb(d)) from task_dates d where d.task_id = t.id), '[]')
  ) into snap
  from tasks t where t.id = task;

  if snap is null then
    return null;
  end if;
  delete from tasks where id = task;
  return snap;
end;
$$;

-- Restore from that snapshot. Definer rights: teammates' comments must come
-- back under their original authors, which the comments policy forbids.
create function public.restore_task(snap jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  insert into tasks select * from jsonb_populate_record(null::tasks, snap->'task');
  insert into task_assignees select * from jsonb_populate_recordset(null::task_assignees, snap->'task_assignees');
  insert into checklist_items select * from jsonb_populate_recordset(null::checklist_items, snap->'checklist_items');
  insert into comments select * from jsonb_populate_recordset(null::comments, snap->'comments');
  insert into task_dates select * from jsonb_populate_recordset(null::task_dates, snap->'task_dates');
end;
$$;

revoke execute on function public.delete_task(uuid), public.restore_task(jsonb) from public, anon;
grant execute on function public.delete_task(uuid), public.restore_task(jsonb) to authenticated, service_role;
