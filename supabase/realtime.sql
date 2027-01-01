-- DevHire realtime live updates.
-- Run once in the Supabase SQL editor (project: lifelink).
-- Adds both DevHire tables to the supabase_realtime publication so the
-- frontend receives postgres_changes events, with replica identity full
-- so DELETE events carry the old row (needed for the owner_id filter).

alter table public.applications replica identity full;
alter table public.university_tasks replica identity full;

-- add table fails if the table is already in the publication; guard it.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'applications'
  ) then
    alter publication supabase_realtime add table public.applications;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'university_tasks'
  ) then
    alter publication supabase_realtime add table public.university_tasks;
  end if;
end $$;
