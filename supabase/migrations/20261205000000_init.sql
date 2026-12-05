-- Görev Takip: initial schema
-- Hierarchy: space (Nötronik) > board (Görev takip çizelgesi) > status column > task

-- Profiles: one per auth user. Login is username + password;
-- the auth email is a hidden "<username>@gorev.local".
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  full_name text,
  created_at timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, username, full_name)
  values (
    new.id,
    split_part(new.email, '@', 1),
    new.raw_user_meta_data ->> 'full_name'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.spaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  position double precision not null default 0,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.boards (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces (id) on delete cascade,
  name text not null,
  position double precision not null default 0,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.statuses (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards (id) on delete cascade,
  name text not null,
  color text not null default '#94a3b8',
  position double precision not null default 0,
  unique (id, board_id)
);

-- Every new board starts with the default columns
create function public.add_default_statuses()
returns trigger
language plpgsql
as $$
begin
  insert into public.statuses (board_id, name, color, position) values
    (new.id, 'Fikirler',    '#a78bfa', 1),
    (new.id, 'Yapılacak',   '#94a3b8', 2),
    (new.id, 'Yapılıyor',   '#60a5fa', 3),
    (new.id, 'İnceleniyor', '#fbbf24', 4),
    (new.id, 'Yapıldı',     '#34d399', 5);
  return new;
end;
$$;

create trigger on_board_created
  after insert on public.boards
  for each row execute function public.add_default_statuses();

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards (id) on delete cascade,
  status_id uuid not null,
  title text not null,
  description text,
  assignee_id uuid references public.profiles (id) on delete set null,
  due_date date,
  position double precision not null default 0,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- the status column must belong to the same board (moving a task between
  -- boards means changing board_id and status_id together)
  foreign key (status_id, board_id) references public.statuses (id, board_id)
);

create index on public.boards (space_id);
create index on public.statuses (board_id);
create index on public.tasks (board_id);
create index on public.tasks (assignee_id);
create index on public.tasks (due_date);

create function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger tasks_touch
  before update on public.tasks
  for each row execute function public.touch_updated_at();

-- Row level security: a small team, every signed-in member sees and edits
-- everything; only own profile is editable. Per-space membership can come later.
alter table public.profiles enable row level security;
alter table public.spaces   enable row level security;
alter table public.boards   enable row level security;
alter table public.statuses enable row level security;
alter table public.tasks    enable row level security;

create policy "members read profiles" on public.profiles
  for select to authenticated using (true);
create policy "own profile update" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "members all spaces" on public.spaces
  for all to authenticated using (true) with check (true);
create policy "members all boards" on public.boards
  for all to authenticated using (true) with check (true);
create policy "members all statuses" on public.statuses
  for all to authenticated using (true) with check (true);
create policy "members all tasks" on public.tasks
  for all to authenticated using (true) with check (true);
