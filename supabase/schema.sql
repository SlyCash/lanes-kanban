-- =====================================================================
--  Kanban Task Board — Supabase schema
--  Run this whole file once in Supabase → SQL Editor → New query → Run.
--  It is idempotent-ish: safe to re-run on an empty project.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
--  Tables
-- ---------------------------------------------------------------------

-- Tasks: one row per card on the board.
create table if not exists public.tasks (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title        text not null check (char_length(btrim(title)) between 1 and 200),
  description  text check (description is null or char_length(description) <= 5000),
  status       text not null default 'todo'
               check (status in ('todo', 'in_progress', 'in_review', 'done')),
  priority     text not null default 'normal'
               check (priority in ('low', 'normal', 'high')),
  due_date     date,
  position     double precision not null default 0,   -- ordering inside a column
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Team members the guest can assign to tasks (no real accounts needed).
create table if not exists public.team_members (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 40),
  color       text not null default '#6366F1' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at  timestamptz not null default now()
);

-- Many-to-many: a task can have several assignees.
create table if not exists public.task_assignees (
  task_id     uuid not null references public.tasks (id) on delete cascade,
  member_id   uuid not null references public.team_members (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (task_id, member_id)
);

-- Custom labels ("Bug", "Feature", "Design", …).
create table if not exists public.labels (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 30),
  color       text not null default '#6366F1' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at  timestamptz not null default now(),
  unique (user_id, name)
);

-- Many-to-many: a task can have several labels.
create table if not exists public.task_labels (
  task_id     uuid not null references public.tasks (id) on delete cascade,
  label_id    uuid not null references public.labels (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (task_id, label_id)
);

-- Comments on a task, shown oldest → newest.
create table if not exists public.comments (
  id          uuid primary key default gen_random_uuid(),
  task_id     uuid not null references public.tasks (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body        text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at  timestamptz not null default now()
);

-- Activity log. Written ONLY by the triggers below (clients can read, never write),
-- so the history can't be forged from the browser.
create table if not exists public.task_activity (
  id          uuid primary key default gen_random_uuid(),
  task_id     uuid not null references public.tasks (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  type        text not null,          -- created | status | title | priority | due_date | description | assigned | unassigned | labeled | unlabeled
  data        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
--  Indexes
-- ---------------------------------------------------------------------
create index if not exists tasks_user_status_pos_idx on public.tasks (user_id, status, position);
create index if not exists team_members_user_idx     on public.team_members (user_id);
create index if not exists labels_user_idx           on public.labels (user_id);
create index if not exists task_assignees_user_idx   on public.task_assignees (user_id);
create index if not exists task_assignees_member_idx on public.task_assignees (member_id);
create index if not exists task_labels_user_idx      on public.task_labels (user_id);
create index if not exists task_labels_label_idx     on public.task_labels (label_id);
create index if not exists comments_task_idx         on public.comments (task_id, created_at);
create index if not exists activity_task_idx         on public.task_activity (task_id, created_at);

-- ---------------------------------------------------------------------
--  Row Level Security — every table is private to the signed-in (guest) user
-- ---------------------------------------------------------------------
alter table public.tasks          enable row level security;
alter table public.team_members   enable row level security;
alter table public.task_assignees enable row level security;
alter table public.labels         enable row level security;
alter table public.task_labels    enable row level security;
alter table public.comments       enable row level security;
alter table public.task_activity  enable row level security;

-- Note: anonymous (guest) users get the `authenticated` role in Supabase,
-- so policies target `authenticated`. `(select auth.uid())` is evaluated once per query.

drop policy if exists "tasks: owner full access" on public.tasks;
create policy "tasks: owner full access" on public.tasks
  for all to authenticated
  using      (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "team_members: owner full access" on public.team_members;
create policy "team_members: owner full access" on public.team_members
  for all to authenticated
  using      (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "labels: owner full access" on public.labels;
create policy "labels: owner full access" on public.labels
  for all to authenticated
  using      (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Join tables: besides owning the row, both sides of the link must be yours.
drop policy if exists "task_assignees: owner full access" on public.task_assignees;
create policy "task_assignees: owner full access" on public.task_assignees
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.tasks t        where t.id = task_id   and t.user_id = (select auth.uid()))
    and exists (select 1 from public.team_members m where m.id = member_id and m.user_id = (select auth.uid()))
  );

drop policy if exists "task_labels: owner full access" on public.task_labels;
create policy "task_labels: owner full access" on public.task_labels
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.tasks t  where t.id = task_id  and t.user_id = (select auth.uid()))
    and exists (select 1 from public.labels l where l.id = label_id and l.user_id = (select auth.uid()))
  );

drop policy if exists "comments: owner read" on public.comments;
create policy "comments: owner read" on public.comments
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "comments: owner insert" on public.comments;
create policy "comments: owner insert" on public.comments
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.tasks t where t.id = task_id and t.user_id = (select auth.uid()))
  );

drop policy if exists "comments: owner delete" on public.comments;
create policy "comments: owner delete" on public.comments
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Activity is read-only for clients (no insert/update/delete policies).
drop policy if exists "task_activity: owner read" on public.task_activity;
create policy "task_activity: owner read" on public.task_activity
  for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
--  Triggers
-- ---------------------------------------------------------------------

-- Keep updated_at fresh.
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists tasks_set_updated_at on public.tasks;
create trigger tasks_set_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- Activity log for task inserts/edits. SECURITY DEFINER so it can write to
-- task_activity even though clients have no insert policy there.
create or replace function public.log_task_activity()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into task_activity (task_id, user_id, type, data)
    values (new.id, new.user_id, 'created', jsonb_build_object('status', new.status));
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into task_activity (task_id, user_id, type, data)
    values (new.id, new.user_id, 'status', jsonb_build_object('from', old.status, 'to', new.status));
  end if;
  if new.title is distinct from old.title then
    insert into task_activity (task_id, user_id, type, data)
    values (new.id, new.user_id, 'title', jsonb_build_object('from', old.title, 'to', new.title));
  end if;
  if new.priority is distinct from old.priority then
    insert into task_activity (task_id, user_id, type, data)
    values (new.id, new.user_id, 'priority', jsonb_build_object('from', old.priority, 'to', new.priority));
  end if;
  if new.due_date is distinct from old.due_date then
    insert into task_activity (task_id, user_id, type, data)
    values (new.id, new.user_id, 'due_date', jsonb_build_object('from', old.due_date, 'to', new.due_date));
  end if;
  if new.description is distinct from old.description then
    insert into task_activity (task_id, user_id, type, data)
    values (new.id, new.user_id, 'description', '{}'::jsonb);
  end if;
  return new;
end $$;

drop trigger if exists tasks_log_activity on public.tasks;
create trigger tasks_log_activity
  after insert or update on public.tasks
  for each row execute function public.log_task_activity();

-- Activity for assignee changes.
create or replace function public.log_assignee_activity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  r record;
  member_name text;
begin
  if tg_op = 'INSERT' then r := new; else r := old; end if;
  -- Skip when the parent task is being deleted (cascade).
  if not exists (select 1 from tasks where id = r.task_id) then
    return null;
  end if;
  select name into member_name from team_members where id = r.member_id;
  insert into task_activity (task_id, user_id, type, data)
  values (r.task_id, r.user_id,
          case when tg_op = 'INSERT' then 'assigned' else 'unassigned' end,
          jsonb_build_object('name', coalesce(member_name, 'a removed member')));
  return null;
end $$;

drop trigger if exists task_assignees_log_activity on public.task_assignees;
create trigger task_assignees_log_activity
  after insert or delete on public.task_assignees
  for each row execute function public.log_assignee_activity();

-- Activity for label changes.
create or replace function public.log_label_activity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  r record;
  label_name text;
begin
  if tg_op = 'INSERT' then r := new; else r := old; end if;
  if not exists (select 1 from tasks where id = r.task_id) then
    return null;
  end if;
  select name into label_name from labels where id = r.label_id;
  insert into task_activity (task_id, user_id, type, data)
  values (r.task_id, r.user_id,
          case when tg_op = 'INSERT' then 'labeled' else 'unlabeled' end,
          jsonb_build_object('name', coalesce(label_name, 'a removed label')));
  return null;
end $$;

drop trigger if exists task_labels_log_activity on public.task_labels;
create trigger task_labels_log_activity
  after insert or delete on public.task_labels
  for each row execute function public.log_label_activity();

-- ---------------------------------------------------------------------
--  Realtime: stream changes to the board (RLS still applies to the stream)
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['tasks', 'task_assignees', 'task_labels', 'team_members', 'labels'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Send full rows on UPDATE/DELETE so filtered realtime subscriptions
-- (user_id=eq.<uid>) also receive deletes.
alter table public.tasks          replica identity full;
alter table public.task_assignees replica identity full;
alter table public.task_labels    replica identity full;
alter table public.team_members   replica identity full;
alter table public.labels         replica identity full;

-- ---------------------------------------------------------------------
--  Table privileges: newer Supabase projects don't grant these by default.
--  RLS above still limits every row to its owner.
-- ---------------------------------------------------------------------
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.tasks, public.team_members, public.task_assignees, public.labels, public.task_labels, public.comments to authenticated;
grant select on public.task_activity to authenticated;
