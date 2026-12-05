-- Custom dated fields per task ("Toplantı", "Ara teslim"...), titled by users.
-- Replaces the fixed "Verildiği tarih" (start_date); old values carry over.
create table public.task_dates (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  label text not null,
  date date not null,
  created_at timestamptz not null default now()
);
create index on public.task_dates (task_id);

insert into public.task_dates (task_id, label, date)
  select id, 'Verildiği tarih', start_date from public.tasks where start_date is not null;
alter table public.tasks drop column start_date;

alter table public.task_dates enable row level security;
create policy "members all task dates" on public.task_dates
  for all to authenticated using (true) with check (true);
grant select, insert, update, delete on public.task_dates to authenticated;
grant all on public.task_dates to service_role;

alter publication supabase_realtime add table public.task_dates;
