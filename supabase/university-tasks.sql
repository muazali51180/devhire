-- DevHire University section — database setup (Supabase / PostgreSQL)
-- Run once in Supabase Dashboard → SQL Editor. Safe to re-run.
--
-- Mirrors public.applications: owner-only row-level security, so a
-- signed-in user can only ever read or change their own university tasks.
-- last_reminded_at is the dedupe stamp used by the deadline-reminders
-- Edge Function (pending tasks due tomorrow are emailed at 09:00 PKT,
-- in the same email as application deadlines).

create table if not exists public.university_tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  subject text not null default '',
  type text not null default 'assignment'
    check (type in ('assignment', 'lab', 'activity', 'test', 'other')),
  deadline date,
  status text not null default 'pending'
    check (status in ('pending', 'done', 'submitted')),
  notes text not null default '',
  link text not null default '',
  last_reminded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- If the table was created by an earlier version of this file without the
-- reminder stamp, add it now.
alter table public.university_tasks
  add column if not exists last_reminded_at timestamptz;

alter table public.university_tasks enable row level security;

-- Owner-only policies. There is deliberately no public/anon access:
-- university tasks are personal, exactly like applications.
drop policy if exists "owner read university tasks" on public.university_tasks;
create policy "owner read university tasks" on public.university_tasks
  for select using (auth.uid() = owner_id);

drop policy if exists "owner insert university tasks" on public.university_tasks;
create policy "owner insert university tasks" on public.university_tasks
  for insert with check (auth.uid() = owner_id);

drop policy if exists "owner update university tasks" on public.university_tasks;
create policy "owner update university tasks" on public.university_tasks
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "owner delete university tasks" on public.university_tasks;
create policy "owner delete university tasks" on public.university_tasks
  for delete using (auth.uid() = owner_id);

create index if not exists university_tasks_owner_status_idx
  on public.university_tasks (owner_id, status);
create index if not exists university_tasks_owner_deadline_idx
  on public.university_tasks (owner_id, deadline);

-- Speeds up the reminder function's daily "due tomorrow" lookup.
create index if not exists university_tasks_deadline_reminder_idx
  on public.university_tasks (deadline)
  where status = 'pending';

-- Keep updated_at honest on every change.
create or replace function public.touch_university_tasks_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists university_tasks_touch_updated_at on public.university_tasks;
create trigger university_tasks_touch_updated_at
  before update on public.university_tasks
  for each row execute function public.touch_university_tasks_updated_at();
