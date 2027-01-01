# DevHire — Job Application Tracker

**Live demo:** https://muazali51180.github.io/devhire/ — opens instantly in demo mode, no sign-up needed.

DevHire tracks a developer's job hunt from wishlist to offer: a Kanban pipeline
(Wishlist → Applied → Interview → Offer → Rejected), deadline reminders,
search/filter/sort, and response-rate stats — instead of scattered email
threads, screenshots and sticky notes.

Built by [Muaz Ali](https://muaz-ali-portfolio.vercel.app), full-stack developer
in Lahore, while applying for paid remote internships himself. It is a real
tool for a real hunt, not a tutorial clone.

## Screenshots

![DevHire landing page](docs/screenshots/landing.png)
*Landing page — instant demo, no sign-up.*

![DevHire applications dashboard](docs/screenshots/dashboard.png)
*Applications board with stats, Today strip and quick add.*

![DevHire University section](docs/screenshots/university.png)
*University section — assignments and labs on a Pending → Done → Submitted board.*

![DevHire on mobile](docs/screenshots/mobile.png)
*Mobile view — installable to the home screen as a PWA.*

## Features

- **Instant demo mode** — seeded with a realistic remote-internship hunt
  (relative dates, so due-soon/overdue highlights always show), saved to
  `localStorage`, resettable in one click. Zero setup for anyone reviewing it.
- **Pipeline board + list view** — drag cards between status columns, or
  switch to a compact list. Fully responsive; columns snap-scroll on mobile.
- **Full application records** — company, role, location, work type
  (remote/hybrid/on-site), salary/stipend, listing link, deadline, applied
  date, status, contact and notes.
- **Deadline intelligence** — overdue and due-within-3-days deadlines are
  highlighted on cards, in the list, and counted in the stats bar. Only
  wishlist/applied items can go overdue; once you are interviewing, the
  application deadline stops mattering.
- **Stats that answer "is my CV working?"** — total applications, interviews,
  offers, response rate (share of submitted applications that got any reply)
  and urgent deadlines.
- **Search, filter, sort** — by text, status and work type; sort by deadline,
  applied date, recency or company.
- **Real accounts with Supabase** — create an account with name, email and
  password, sign in with email + password (forgot-password reset and a
  6-digit email-code option included), Postgres storage, and row-level
  security so every user only ever sees their own rows.
- **Email deadline reminders** — a Supabase Edge Function + `pg_cron` job
  emails you at 9:00 AM PKT the day before any wishlist/applied deadline,
  so a closing date never slips past unnoticed. Setup below.
- **University section** — Moellim assignments, labs, activities and tests
  with subject, type, deadline and Pending → Done → Submitted board, in
  the same app and the same reminder email. Setup: run
  `supabase/university-tasks.sql` once, then redeploy the Edge Function.
- **Quick add + Today strip** — type just a company or task title and press
  Enter (defaults filled in, edit details later); overdue / due-today /
  due-tomorrow counts across both sections filter the board in one tap.
- **Realtime live updates** — in account mode the board subscribes to
  Supabase Realtime (`postgres_changes` on your own applications and
  university tasks), so changes made on another device appear automatically
  with a "Live" indicator in the topbar. Setup: run
  `supabase/realtime.sql` once.
- **Installable PWA** — web manifest + icons, so DevHire installs to the
  home screen (Install button appears when the browser offers it).

## Case study

### Problem

Applying for internships means juggling dozens of listings across LinkedIn,
Rozee, company career pages and email. Deadlines live in screenshots,
follow-ups live in memory, and there is no honest answer to "how many of my
applications actually got a response?" Spreadsheets work until they don't —
no status pipeline, no deadline highlighting, painful on a phone.

### Solution

A focused tracker with exactly the five stages a real hunt moves through.
The board makes the pipeline visible at a glance; deadline states surface
what needs action today; the response-rate stat turns the hunt into a
feedback loop for improving the CV and application quality. Demo mode means
an employer can evaluate the whole product in ten seconds without creating
an account — the same showcase pattern used in
[Match Wallet](https://muazali51180.github.io/match-wallet/).

### Architecture

```
React 19 + TypeScript (strict) + Vite
├── src/components/   Landing, Dashboard (board/list), cards, modals
├── src/lib/store.ts  One ApplicationStore interface, two backends
│   ├── DemoStore       seeded data + localStorage
│   └── SupabaseStore   Postgres via @supabase/supabase-js
├── src/lib/stats.ts  response rate, urgent deadlines (pure, testable)
├── src/lib/dates.ts  deadline states: overdue / due-soon / upcoming
└── supabase/         schema.sql (table + RLS), reminders.sql (pg_cron
                      schedule), functions/deadline-reminders (Edge
                      Function that emails tomorrow's deadlines)
```

Deployed as a static site to GitHub Pages via GitHub Actions
(`.github/workflows/pages.yml`): every push to `main` type-checks, builds
with Vite (base `/devhire/`) and publishes `dist/`.

### Key decisions

- **Demo-first, account-optional.** The UI talks to an `ApplicationStore`
  interface and never knows which backend is active. With no Supabase
  config, the app is fully functional on seeded local data; add config and
  sign-in appears, with the same UI on real Postgres rows.
- **Runtime config, not build-time secrets.** `public/config.js` is loaded
  before the app bundle, so the deployed build can be pointed at a Supabase
  project without rebuilding. The anon key is safe to expose — RLS is the
  security boundary, and there are deliberately **no** public/anon policies:
  application data is personal.
- **Email + password auth.** Supabase Auth hashes passwords server-side;
  the app never sees or stores them. A 6-digit email code remains as a
  secondary sign-in option so accounts created before passwords existed
  are never locked out, and forgot-password sends a reset link.
- **Salary as free text.** Real listings say "PKR 35,000–50,000/month",
  "$300/month" or nothing at all. A numeric field would force fake
  precision; text keeps the record honest.
- **Relative seed dates.** Demo deadlines are generated from today, so the
  overdue/due-soon states demonstrate themselves whenever the demo is
  opened, instead of rotting into all-overdue within a month.
- **No UI framework.** Hand-written CSS with custom properties — dark theme,
  mobile-first, ~11 KB. The whole app ships at ~140 KB gzipped including
  Supabase and icons.

## Tech stack

React · TypeScript · Vite · Supabase (Postgres + Auth + RLS) · Lucide icons ·
GitHub Pages + GitHub Actions

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173/devhire/
npm run build      # type-check + production build to dist/
npm run preview    # preview the production build
```

Demo mode works out of the box — no environment variables needed.

## Connect a real Supabase backend

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste [`supabase/schema.sql`](supabase/schema.sql), run it.
3. **Email templates** — password sign-in needs no template, but the
   secondary email-code option uses a 6-digit code, not a link. In
   **Authentication → Email Templates → Magic Link**, make sure the template
   body includes the code token, e.g.:

   ```html
   <h2>Your DevHire sign-in code</h2>
   <p>Enter this 6-digit code to sign in:</p>
   <p style="font-size:28px;font-weight:bold;letter-spacing:4px">{{ .Token }}</p>
   <p>The code expires soon. If you did not request it, ignore this email.</p>
   ```

   Without `{{ .Token }}` in the template, Supabase emails a link instead of
   a code and the OTP screen cannot be completed. (Optionally set the
   template subject to "Your DevHire sign-in code".)
4. **Custom SMTP (recommended)** — Supabase's built-in email sender is
   heavily rate-limited ("email rate limit exceeded" after a few sends).
   In **Authentication → SMTP Settings**, enable custom SMTP with
   [Resend](https://resend.com): host `smtp.resend.com`, port `465`,
   username `resend`, password = your Resend API key, sender email
   `onboarding@resend.dev` (or an address on your verified domain), sender
   name `DevHire`. Note: until you verify a domain in Resend, it can only
   send to the email address you signed up to Resend with.
5. In **Authentication → URL Configuration**, set the Site URL to your site
   (e.g. `https://muazali51180.github.io/devhire/`) and add the same URL
   under **Redirect URLs** — confirmation and password-reset emails link
   back to it.
6. Copy the Project URL and anon (publishable) key from
   **Settings → API** into [`public/config.js`](public/config.js).

Reload — a **Sign in** button appears, and signed-in users get their own
private tracker synced to Postgres. (Build-time alternative:
`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` environment variables.)

## Email reminders

Signed-in users get an email at **9:00 AM PKT** the day before any
wishlist/applied deadline. It runs entirely on free tiers: a Supabase Edge
Function (`supabase/functions/deadline-reminders/`) queries applications due
tomorrow, looks up each owner's email, and sends one summary email per user
via [Resend](https://resend.com). A `pg_cron` job triggers it daily, and a
`last_reminded_at` stamp prevents duplicates if the job ever runs twice.
Demo mode has no accounts, so no reminders there.

One-time setup:

1. **Resend account** — sign up free at [resend.com](https://resend.com)
   (100 emails/day free) and create an API key. ⚠️ Until you verify your
   own domain in Resend, the default sender `onboarding@resend.dev` can
   only email **the address you signed up to Resend with** — so sign up
   with the same email you use in DevHire, or verify a domain and set the
   `REMINDER_FROM_EMAIL` secret to an address on it.
2. **Deploy the function** — Dashboard → **Edge Functions** → *Deploy a new
   function* → name it `deadline-reminders` and paste in
   [`supabase/functions/deadline-reminders/index.ts`](supabase/functions/deadline-reminders/index.ts).
   (CLI alternative: `supabase functions deploy deadline-reminders`.)
3. **Set secrets** — Dashboard → **Edge Functions → Secrets**: add
   `RESEND_API_KEY` with your Resend key. `SUPABASE_URL` and
   `SUPABASE_SERVICE_ROLE_KEY` are provided to functions automatically —
   do not add them yourself. Optional: `REMINDER_FROM_EMAIL`,
   `DEVHIRE_URL`. Without `RESEND_API_KEY` the function runs in log-only
   mode (visible in the function logs), which is a safe way to test first.
4. **Schedule it** — open [`supabase/reminders.sql`](supabase/reminders.sql),
   replace `PASTE_YOUR_SERVICE_ROLE_KEY_HERE` with the `service_role` key
   from **Settings → API**, then paste the file into **SQL Editor** and run
   it. It adds the dedupe column, enables `pg_cron` + `pg_net`, and
   schedules the daily 04:00 UTC (09:00 PKT) call. Never commit the
   filled-in SQL — the service-role key bypasses row-level security.
   (Tidier: store the key in Supabase **Vault** as `service_role_key` and
   build the header from
   `(select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')`.)
5. **Test it** — add an application with tomorrow's date as the deadline,
   then invoke the function once from the Dashboard (Edge Functions →
   `deadline-reminders` → *Test*), sending the service-role key as the
   `Authorization: Bearer …` header. `{"dry_run": true}` as the body
   reports who would be emailed without sending anything.

## Deploy

Push to `main` on GitHub with **Settings → Pages → Source: GitHub Actions**
enabled. The included workflow builds and deploys automatically.

## License

[MIT](LICENSE) © 2026 Muaz Ali
