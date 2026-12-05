-- ClickUp-like structure: status groups, more task fields, multiple
-- assignees, checklist, comments.

-- Admin scripts (secret key) act as service_role: give it access too
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;

-- Status groups: Aktif değil / Aktif / Bitti
alter table public.statuses
  add column category text not null default 'active'
  check (category in ('not_started', 'active', 'done'));
update public.statuses set category = 'not_started' where name in ('Fikirler', 'Yapılacak');
update public.statuses set category = 'done' where name in ('Yapıldı');

create or replace function public.add_default_statuses()
returns trigger
language plpgsql
as $$
begin
  insert into public.statuses (board_id, name, color, category, position) values
    (new.id, 'Görev fikirleri', '#8b5cf6', 'not_started', 1),
    (new.id, 'Yapılacak',       '#64748b', 'not_started', 2),
    (new.id, 'Yapılıyor',       '#3b82f6', 'active',      3),
    (new.id, 'İnceleniyor',     '#f59e0b', 'active',      4),
    (new.id, 'Bitti',           '#10b981', 'done',        5);
  return new;
end;
$$;

alter table public.spaces add column color text not null default '#3b82f6';

-- Task dates: given (start), planned finish (due), finished (completed)
alter table public.tasks
  add column start_date date,
  add column completed_at date,
  add column priority smallint check (priority between 1 and 4);

-- Finished date fills itself when a task enters a "done" status and clears
-- when it leaves; it stays editable by hand.
create function public.set_completed_at()
returns trigger
language plpgsql
as $$
declare
  cat text;
begin
  if tg_op = 'INSERT' or new.status_id is distinct from old.status_id then
    select category into cat from public.statuses where id = new.status_id;
    if cat = 'done' then
      new.completed_at = coalesce(new.completed_at, current_date);
    else
      new.completed_at = null;
    end if;
  end if;
  return new;
end;
$$;

create trigger tasks_completed_at
  before insert or update on public.tasks
  for each row execute function public.set_completed_at();

-- Several people per task
create table public.task_assignees (
  task_id uuid not null references public.tasks (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  primary key (task_id, profile_id)
);
insert into public.task_assignees (task_id, profile_id)
  select id, assignee_id from public.tasks where assignee_id is not null;
alter table public.tasks drop column assignee_id;

create table public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  body text not null,
  done boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now()
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null default auth.uid(),
  body text not null,
  created_at timestamptz not null default now()
);

create index on public.task_assignees (profile_id);
create index on public.checklist_items (task_id);
create index on public.comments (task_id);

alter table public.task_assignees  enable row level security;
alter table public.checklist_items enable row level security;
alter table public.comments        enable row level security;

create policy "members all assignees" on public.task_assignees
  for all to authenticated using (true) with check (true);
create policy "members all checklist" on public.checklist_items
  for all to authenticated using (true) with check (true);
create policy "members read comments" on public.comments
  for select to authenticated using (true);
create policy "members write own comments" on public.comments
  for insert to authenticated with check (author_id = auth.uid());
create policy "own comments delete" on public.comments
  for delete to authenticated using (author_id = auth.uid());

grant select, insert, update, delete on public.task_assignees,
  public.checklist_items to authenticated;
grant select, insert, delete on public.comments to authenticated;
grant all on public.task_assignees, public.checklist_items, public.comments to service_role;
