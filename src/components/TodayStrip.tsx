import { AlarmClock, CalendarClock, Sun, X } from 'lucide-react';
import type { Application, UniversityTask } from '../types';
import { daysUntil } from '../lib/dates';

export type DeadlineFilter = 'today' | 'tomorrow' | 'overdue';

interface Props {
  applications: Application[];
  tasks: UniversityTask[];
  active: DeadlineFilter | null;
  onSelect: (filter: DeadlineFilter | null) => void;
}

/** Deadlines that still need action: wishlist/applied apps, pending tasks. */
function urgentDays(deadline: string, status: string): number | null {
  if (!deadline) return null;
  if (status !== 'wishlist' && status !== 'applied' && status !== 'pending') {
    return null;
  }
  return daysUntil(deadline);
}

export function countByFilter(
  applications: Application[],
  tasks: UniversityTask[],
  filter: DeadlineFilter,
): { applications: number; tasks: number } {
  const matches = (days: number | null) =>
    days !== null &&
    (filter === 'today' ? days === 0 : filter === 'tomorrow' ? days === 1 : days < 0);
  return {
    applications: applications.filter((a) => matches(urgentDays(a.deadline, a.status)))
      .length,
    tasks: tasks.filter((t) => matches(urgentDays(t.deadline, t.status))).length,
  };
}

/**
 * "What needs me now?" strip across both sections. Tapping a chip filters
 * the board/list to just those deadlines; tapping again clears it.
 */
export default function TodayStrip({ applications, tasks, active, onSelect }: Props) {
  const chips: { key: DeadlineFilter; label: string; icon: typeof Sun }[] = [
    { key: 'overdue', label: 'Overdue', icon: AlarmClock },
    { key: 'today', label: 'Due today', icon: Sun },
    { key: 'tomorrow', label: 'Due tomorrow', icon: CalendarClock },
  ];

  return (
    <section className="today-strip" aria-label="Deadlines needing attention">
      <span className="today-strip__label">Today</span>
      {chips.map(({ key, label, icon: Icon }) => {
        const counts = countByFilter(applications, tasks, key);
        const total = counts.applications + counts.tasks;
        const isActive = active === key;
        return (
          <button
            key={key}
            type="button"
            className={`today-chip today-chip--${key}${isActive ? ' is-active' : ''}`}
            aria-pressed={isActive}
            onClick={() => onSelect(isActive ? null : key)}
            title={
              total === 0
                ? `Nothing ${label.toLowerCase()}`
                : `${counts.applications} application(s), ${counts.tasks} university task(s) — tap to filter`
            }
          >
            <Icon size={14} /> {label}
            <span className="today-chip__count">{total}</span>
          </button>
        );
      })}
      {active && (
        <button
          type="button"
          className="today-chip today-chip--clear"
          onClick={() => onSelect(null)}
        >
          <X size={14} /> Show all
        </button>
      )}
    </section>
  );
}
