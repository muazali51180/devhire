-- DevHire database schema (Supabase / PostgreSQL)
-- Run once in Supabase Dashboard → SQL Editor.
--
-- One table, owner-only access: row-level security makes sure a signed-in
-- user can only ever read or change their own applications.

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  company text not null,
  role text not null,
  location text not null default '',
  work_type text not null default 'remote'
    check (work_type in ('remote', 'hybrid', 'onsite')),
  salary text not null default '',
  link text not null default '',
  deadline date,
  applied_date date,
  status text not null default 'wishlist'
    check (status in ('wishlist', 'applied', 'interview', 'offer', 'rejected')),
  notes text not null default '',
  contact text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.applications enable row level security;

-- Owner-only policies. There is deliberately no public/anon access:
-- DevHire data is personal, unlike a public listing platform.
create policy "owner read applications" on public.applications
  for select using (auth.uid() = owner_id);
create policy "owner insert applications" on public.applications
  for insert with check (auth.uid() = owner_id);
create policy "owner update applications" on public.applications
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner delete applications" on public.applications
  for delete using (auth.uid() = owner_id);

create index if not exists applications_owner_status_idx
  on public.applications (owner_id, status);
create index if not exists applications_owner_deadline_idx
  on public.applications (owner_id, deadline);

-- Keep updated_at honest on every change.
create or replace function public.touch_applications_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists applications_touch_updated_at on public.applications;
create trigger applications_touch_updated_at
  before update on public.applications
  for each row execute function public.touch_applications_updated_at();
