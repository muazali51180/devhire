/** Small date helpers. All dates in DevHire are plain yyyy-mm-dd strings. */

export function todayISO(): string {
  return toISO(new Date());
}

export function toISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** ISO date `days` from today (negative = in the past). Used for demo seeds. */
export function offsetISO(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toISO(date);
}

/** Whole days from today until `iso` (negative = already passed). */
export function daysUntil(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

/** "12 Jan 2027" — compact and unambiguous. */
export function formatDate(iso: string): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export type DeadlineState = 'overdue' | 'due-soon' | 'upcoming' | 'none';

/**
 * How urgent a deadline is. Only wishlist/applied applications and
 * pending university tasks can be "overdue" — once you are interviewing
 * (or the task is done/submitted), the deadline no longer matters.
 */
export function deadlineState(deadline: string, status: string): DeadlineState {
  if (!deadline) return 'none';
  if (status !== 'wishlist' && status !== 'applied' && status !== 'pending') {
    return 'upcoming';
  }
  const days = daysUntil(deadline);
  if (days < 0) return 'overdue';
  if (days <= 3) return 'due-soon';
  return 'upcoming';
}

/** Human label like "Due today", "Due in 2 days", "3 days overdue". */
export function deadlineLabel(deadline: string): string {
  const days = daysUntil(deadline);
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  if (days > 1) return `Due in ${days} days`;
  if (days === -1) return '1 day overdue';
  return `${-days} days overdue`;
}
