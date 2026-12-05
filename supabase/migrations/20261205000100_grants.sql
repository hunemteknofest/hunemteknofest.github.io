-- New Supabase projects do not expose public tables to the Data API by
-- default: grant signed-in users access; RLS policies still decide rows.
grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.spaces, public.boards,
  public.statuses, public.tasks to authenticated;
