-- Live updates: publish changes of these tables to Supabase Realtime
-- (RLS still applies, only signed-in members receive them)
alter publication supabase_realtime add table
  public.spaces, public.boards, public.statuses, public.tasks,
  public.task_assignees, public.checklist_items, public.comments;
