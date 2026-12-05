-- Members page shows only "son görülme": the function no longer reads
-- auth.users, so it no longer needs definer rights over it.
drop function public.team_members();
