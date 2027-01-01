-- DevHire email deadline reminders — database + schedule setup.
-- Run once in Supabase Dashboard → SQL Editor, AFTER deploying the
-- `deadline-reminders` Edge Function (supabase/functions/deadline-reminders).
--
-- What this does:
--   1. Adds applications.last_reminded_at (dedupe stamp used by the function).
--   2. Enables pg_cron (scheduler) and pg_net (HTTP calls from Postgres).
--   3. Schedules a daily job at 04:00 UTC = 09:00 PKT that calls the Edge
--      Function, which emails every user whose wishlist/applied deadline
--      is tomorrow.
--
-- ⚠️ BEFORE RUNNING: replace PASTE_YOUR_SERVICE_ROLE_KEY_HERE below with the
-- project's service_role key (Dashboard → Settings → API → service_role).
-- That key bypasses row-level security — treat it like a password. It only
-- lives in this cron job definition inside your own database; never commit
-- the filled-in version to GitHub. (Tidier alternative: store it in Supabase
-- Vault and read it in the headers — see README "Email reminders".)

-- 1. Dedupe stamp ------------------------------------------------------------
alter table public.applications
  add column if not exists last_reminded_at timestamptz;

-- Speeds up the function's daily "due tomorrow" lookup.
create index if not exists applications_deadline_reminder_idx
  on public.applications (deadline)
  where status in ('wishlist', 'applied');

-- 2. Extensions --------------------------------------------------------------
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 3. Daily schedule ----------------------------------------------------------
-- Remove any previous version of this job first, so re-running this file
-- updates the schedule instead of erroring or duplicating it.
do $$
begin
  if exists (select 1 from cron.job where jobname = 'devhire-deadline-reminders') then
    perform cron.unschedule('devhire-deadline-reminders');
  end if;
end
$$;

select cron.schedule(
  'devhire-deadline-reminders',
  '0 4 * * *', -- 04:00 UTC every day = 09:00 PKT
  $$
  select net.http_post(
    url := 'https://cosmcgsioaefeawbdbrn.supabase.co/functions/v1/deadline-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer PASTE_YOUR_SERVICE_ROLE_KEY_HERE'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);

-- Verify afterwards (run these separately):
--   select jobname, schedule, active from cron.job;
--   select * from cron.job_run_details order by start_time desc limit 5;
--   select status_code, content from net._http_response order by created desc limit 5;
