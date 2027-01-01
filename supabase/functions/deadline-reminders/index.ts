// DevHire — email deadline reminders (Supabase Edge Function, Deno).
//
// Runs once a day from pg_cron (see supabase/reminders.sql, 04:00 UTC =
// 09:00 PKT). Finds applications whose deadline is TOMORROW (Pakistan time)
// and whose status is still wishlist/applied, plus university tasks due
// tomorrow that are still pending, then emails each owner ONE summary of
// everything due tomorrow (both sections in a single email).
//
// Email goes through Resend (https://resend.com, free tier) when the
// RESEND_API_KEY secret is set. Without it the function only logs what it
// would have sent — and does NOT mark rows as reminded, so adding the key
// later and re-running still sends that day's reminders.
//
// Secrets (Dashboard → Edge Functions → Secrets):
//   RESEND_API_KEY        your Resend API key (optional; log-only without it)
//   REMINDER_FROM_EMAIL   optional, default "DevHire <onboarding@resend.dev>"
//   DEVHIRE_URL           optional, default the live GitHub Pages site
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically.
//
// Dedupe: last_reminded_at (on both tables) is stamped after a successful
// send, and rows already reminded today (PKT) are skipped, so a cron retry
// or a manual re-run never double-emails anyone.

import { createClient } from 'jsr:@supabase/supabase-js@2';

const DEVHIRE_URL =
  Deno.env.get('DEVHIRE_URL') ?? 'https://muazali51180.github.io/devhire/';
const FROM_EMAIL =
  Deno.env.get('REMINDER_FROM_EMAIL') ?? 'DevHire <onboarding@resend.dev>';

interface DueApplication {
  id: string;
  owner_id: string;
  company: string;
  role: string;
  location: string;
  work_type: string;
  salary: string;
  link: string;
  deadline: string; // yyyy-mm-dd
  status: string;
}

interface DueUniversityTask {
  id: string;
  owner_id: string;
  title: string;
  subject: string;
  type: string;
  link: string;
  deadline: string; // yyyy-mm-dd
  status: string;
}

/** yyyy-mm-dd for a Date, in UTC terms (caller shifts to PKT first). */
function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** "2 Jan 2027" from a yyyy-mm-dd string. */
function prettyDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function reminderEmailHtml(apps: DueApplication[], tasks: DueUniversityTask[]): string {
  const rows = apps
    .map((app) => {
      const meta = [app.location, app.work_type, app.salary]
        .filter(Boolean)
        .map(escapeHtml)
        .join(' · ');
      const listing = app.link
        ? ` &nbsp;<a href="${escapeHtml(app.link)}" style="color:#34d399;">View listing</a>`
        : '';
      return `
        <tr>
          <td style="padding:14px 16px;border:1px solid #26313f;border-radius:10px;background:#131a24;">
            <div style="font-size:16px;font-weight:700;color:#f3f6fb;">
              ${escapeHtml(app.company)} — ${escapeHtml(app.role)}
            </div>
            <div style="margin-top:4px;font-size:13px;color:#9fb0c3;">
              ${meta}${meta ? ' · ' : ''}Status: ${escapeHtml(app.status)}${listing}
            </div>
            <div style="margin-top:6px;font-size:13px;color:#fbbf24;">
              ⏰ Deadline: tomorrow, ${prettyDate(app.deadline)}
            </div>
          </td>
        </tr>
        <tr><td style="height:10px;"></td></tr>`;
    })
    .join('');

  const taskRows = tasks
    .map((task) => {
      const meta = [task.subject, task.type].filter(Boolean).map(escapeHtml).join(' · ');
      const open = task.link
        ? ` &nbsp;<a href="${escapeHtml(task.link)}" style="color:#34d399;">Open in Moellim</a>`
        : '';
      return `
        <tr>
          <td style="padding:14px 16px;border:1px solid #26313f;border-radius:10px;background:#131a24;">
            <div style="font-size:16px;font-weight:700;color:#f3f6fb;">
              🎓 ${escapeHtml(task.title)}
            </div>
            <div style="margin-top:4px;font-size:13px;color:#9fb0c3;">
              ${meta}${meta ? ' · ' : ''}Status: ${escapeHtml(task.status)}${open}
            </div>
            <div style="margin-top:6px;font-size:13px;color:#fbbf24;">
              ⏰ Deadline: tomorrow, ${prettyDate(task.deadline)}
            </div>
          </td>
        </tr>
        <tr><td style="height:10px;"></td></tr>`;
    })
    .join('');

  const sectionHead = (label: string) => `
      <tr>
        <td style="padding:4px 0 10px;font-size:13px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:#9fb0c3;">
          ${label}
        </td>
      </tr>`;

  const count = apps.length + tasks.length;
  const intro =
    tasks.length === 0
      ? `${count === 1 ? 'One application deadline is' : `${count} application deadlines are`} coming up`
      : apps.length === 0
        ? `${count === 1 ? 'One university deadline is' : `${count} university deadlines are`} coming up`
        : `${count} deadlines (applications + university) are coming up`;
  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#0b1017;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;">
      <tr>
        <td style="padding-bottom:6px;font-size:22px;font-weight:800;color:#f3f6fb;">
          Dev<span style="color:#34d399;">Hire</span> deadline reminder
        </td>
      </tr>
      <tr>
        <td style="padding-bottom:18px;font-size:14px;line-height:1.5;color:#c6d2e0;">
          ${intro} <strong style="color:#f3f6fb;">tomorrow</strong>. A quick
          review today beats a missed deadline tomorrow.
        </td>
      </tr>
      ${apps.length > 0 && tasks.length > 0 ? sectionHead('Applications') : ''}
      ${rows}
      ${apps.length > 0 && tasks.length > 0 ? sectionHead('University') : ''}
      ${taskRows}
      <tr>
        <td style="padding-top:8px;">
          <a href="${DEVHIRE_URL}"
             style="display:inline-block;padding:12px 20px;border-radius:10px;background:#34d399;color:#06281c;font-size:14px;font-weight:700;text-decoration:none;">
            Open DevHire
          </a>
        </td>
      </tr>
      <tr>
        <td style="padding-top:18px;font-size:12px;line-height:1.5;color:#7286a0;">
          You are getting this because email reminders are on for your DevHire
          account. Deadlines are checked every morning at 9:00 AM PKT.
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

async function sendViaResend(
  apiKey: string,
  to: string,
  subject: string,
  html: string,
): Promise<void> {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: FROM_EMAIL, to: [to], subject, html }),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Resend ${response.status}: ${detail.slice(0, 300)}`);
  }
}

Deno.serve(async (request: Request) => {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return Response.json(
      { error: 'SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not available' },
      { status: 500 },
    );
  }

  // Only the cron job (which sends the service-role key) may trigger this.
  // A signed-in user's JWT or the anon key is not enough: this function
  // reads every user's applications, bypassing RLS by design.
  const authHeader = request.headers.get('Authorization') ?? '';
  if (authHeader !== `Bearer ${serviceRoleKey}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Optional {"dry_run": true} body: report who would be emailed, send and
  // stamp nothing. Handy for testing right after deployment.
  let dryRun = false;
  try {
    const body = await request.json();
    dryRun = body?.dry_run === true;
  } catch {
    // Empty/invalid body is fine — the cron job sends {}.
  }

  // "Tomorrow" in Pakistan time (UTC+5, no DST): shift now into PKT, take
  // that calendar date, add one day.
  const pktNow = new Date(Date.now() + 5 * 60 * 60 * 1000);
  const todayPkt = isoDate(pktNow);
  const tomorrowPkt = isoDate(new Date(pktNow.getTime() + 24 * 60 * 60 * 1000));
  // Start of today PKT as a real instant, for the dedupe comparison.
  const todayStartIso = `${todayPkt}T00:00:00+05:00`;

  // Service-role client: bypasses RLS, which is exactly what a reminder
  // job needs (it serves all users, not one signed-in session).
  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  const { data, error } = await supabase
    .from('applications')
    .select(
      'id, owner_id, company, role, location, work_type, salary, link, deadline, status',
    )
    .eq('deadline', tomorrowPkt)
    .in('status', ['wishlist', 'applied'])
    .or(`last_reminded_at.is.null,last_reminded_at.lt.${todayStartIso}`)
    .order('company');

  if (error) {
    console.error('applications query failed:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }

  const due = (data ?? []) as DueApplication[];

  // University tasks due tomorrow, still pending. If the table does not
  // exist yet (function redeployed before university-tasks.sql was run),
  // log and carry on with applications only — reminders must not break.
  let dueTasks: DueUniversityTask[] = [];
  const { data: taskData, error: taskError } = await supabase
    .from('university_tasks')
    .select('id, owner_id, title, subject, type, link, deadline, status')
    .eq('deadline', tomorrowPkt)
    .eq('status', 'pending')
    .or(`last_reminded_at.is.null,last_reminded_at.lt.${todayStartIso}`)
    .order('subject');
  if (taskError) {
    console.error('university_tasks query failed (continuing):', taskError.message);
  } else {
    dueTasks = (taskData ?? []) as DueUniversityTask[];
  }

  // Group by owner so each person gets ONE email covering both sections.
  interface OwnerDue {
    apps: DueApplication[];
    tasks: DueUniversityTask[];
  }
  const byOwner = new Map<string, OwnerDue>();
  const bucket = (ownerId: string): OwnerDue => {
    const existing = byOwner.get(ownerId) ?? { apps: [], tasks: [] };
    byOwner.set(ownerId, existing);
    return existing;
  };
  for (const app of due) bucket(app.owner_id).apps.push(app);
  for (const task of dueTasks) bucket(task.owner_id).tasks.push(task);

  const resendKey = Deno.env.get('RESEND_API_KEY');
  const summary = {
    date_checked_pkt: todayPkt,
    deadline_date: tomorrowPkt,
    applications_due: due.length,
    university_tasks_due: dueTasks.length,
    owners: byOwner.size,
    emails_sent: 0,
    log_only: !resendKey,
    dry_run: dryRun,
    failures: [] as string[],
  };

  for (const [ownerId, { apps, tasks }] of byOwner) {
    // Owner email lives in auth.users, reachable only via the admin API.
    const { data: userData, error: userError } =
      await supabase.auth.admin.getUserById(ownerId);
    const email = userData?.user?.email;
    if (userError || !email) {
      summary.failures.push(
        `owner ${ownerId}: ${userError?.message ?? 'no email on account'}`,
      );
      continue;
    }

    const total = apps.length + tasks.length;
    const subject =
      tasks.length === 0
        ? apps.length === 1
          ? `⏰ Deadline tomorrow: ${apps[0].role} at ${apps[0].company}`
          : `⏰ ${apps.length} application deadlines tomorrow`
        : apps.length === 0
          ? tasks.length === 1
            ? `⏰ University deadline tomorrow: ${tasks[0].title}`
            : `⏰ ${tasks.length} university deadlines tomorrow`
          : `⏰ ${total} deadlines tomorrow (applications + university)`;

    if (dryRun) {
      console.log(`[dry-run] would email ${email}: ${subject}`);
      continue;
    }

    if (!resendKey) {
      // Log-only mode: do not stamp last_reminded_at (see header comment).
      console.log(
        `[log-only, set RESEND_API_KEY to send] would email ${email}: ${subject}`,
      );
      continue;
    }

    try {
      await sendViaResend(resendKey, email, subject, reminderEmailHtml(apps, tasks));
    } catch (err) {
      summary.failures.push(
        `${email}: ${err instanceof Error ? err.message : String(err)}`,
      );
      continue; // Not stamped, so tomorrow's run can retry if still relevant.
    }

    summary.emails_sent += 1;

    const stamp = new Date().toISOString();
    if (apps.length > 0) {
      const { error: stampError } = await supabase
        .from('applications')
        .update({ last_reminded_at: stamp })
        .in(
          'id',
          apps.map((app) => app.id),
        );
      if (stampError) {
        // Email already sent; a failed stamp only risks a duplicate on a
        // same-day re-run, so report it but don't fail the whole job.
        summary.failures.push(`${email}: sent, but stamp failed: ${stampError.message}`);
      }
    }
    if (tasks.length > 0) {
      const { error: stampError } = await supabase
        .from('university_tasks')
        .update({ last_reminded_at: stamp })
        .in(
          'id',
          tasks.map((task) => task.id),
        );
      if (stampError) {
        summary.failures.push(
          `${email}: sent, but university stamp failed: ${stampError.message}`,
        );
      }
    }
  }

  console.log('deadline-reminders summary:', JSON.stringify(summary));
  return Response.json(summary);
});
