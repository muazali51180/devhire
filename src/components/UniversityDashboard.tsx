import { useMemo, useState } from 'react';
import {
  AlarmClock,
  CalendarClock,
  CheckCircle2,
  GraduationCap,
  Hourglass,
  Inbox,
  LayoutGrid,
  List,
  Plus,
  Search,
  SearchX,
  Send,
  X,
} from 'lucide-react';
import type {
  UniversitySortKey,
  UniversityStatus,
  UniversityTask,
  UniversityType,
} from '../types';
import {
  UNIVERSITY_SORT_LABELS,
  UNIVERSITY_STATUSES,
  UNIVERSITY_STATUS_LABELS,
  UNIVERSITY_TYPES,
  UNIVERSITY_TYPE_LABELS,
} from '../types';
import { computeUniversityStats } from '../lib/stats';
import { daysUntil, deadlineLabel, deadlineState, formatDate } from '../lib/dates';
import UniversityTaskCard from './UniversityTaskCard';
import QuickAdd from './QuickAdd';
import type { DeadlineFilter } from './TodayStrip';

interface Props {
  tasks: UniversityTask[];
  loading: boolean;
  onAdd: (status: UniversityStatus) => void;
  onEdit: (task: UniversityTask) => void;
  onDelete: (task: UniversityTask) => void;
  onMove: (id: string, status: UniversityStatus) => void;
  onQuickAdd: (title: string) => Promise<void>;
  deadlineFilter: DeadlineFilter | null;
}

type ViewMode = 'board' | 'list';

function sortTasks(tasks: UniversityTask[], sort: UniversitySortKey): UniversityTask[] {
  const sorted = [...tasks];
  switch (sort) {
    case 'subject':
      return sorted.sort(
        (a, b) =>
          a.subject.localeCompare(b.subject) || a.title.localeCompare(b.title),
      );
    case 'createdAt':
      return sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    case 'deadline':
    default:
      // Soonest deadline first; tasks without one go last.
      return sorted.sort((a, b) =>
        a.deadline && b.deadline
          ? a.deadline.localeCompare(b.deadline)
          : a.deadline
            ? -1
            : b.deadline
              ? 1
              : b.createdAt.localeCompare(a.createdAt),
      );
  }
}

export default function UniversityDashboard({
  tasks,
  loading,
  onAdd,
  onEdit,
  onDelete,
  onMove,
  onQuickAdd,
  deadlineFilter,
}: Props) {
  const [view, setView] = useState<ViewMode>('board');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<UniversityStatus | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<UniversityType | 'all'>('all');
  const [sort, setSort] = useState<UniversitySortKey>('deadline');
  const [dragOver, setDragOver] = useState<UniversityStatus | null>(null);

  const stats = useMemo(() => computeUniversityStats(tasks), [tasks]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = tasks.filter((t) => {
      if (deadlineFilter) {
        if (!t.deadline || t.status !== 'pending') return false;
        const days = daysUntil(t.deadline);
        if (deadlineFilter === 'today' && days !== 0) return false;
        if (deadlineFilter === 'tomorrow' && days !== 1) return false;
        if (deadlineFilter === 'overdue' && days >= 0) return false;
      }
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      if (!needle) return true;
      return [t.title, t.subject, t.notes].join(' ').toLowerCase().includes(needle);
    });
    return sortTasks(filtered, sort);
  }, [tasks, query, statusFilter, typeFilter, sort, deadlineFilter]);

  const statCards = [
    { icon: GraduationCap, label: 'Total tasks', value: stats.total },
    { icon: Hourglass, label: 'Pending', value: stats.pending },
    { icon: CalendarClock, label: 'Due this week', value: stats.dueThisWeek },
    { icon: Send, label: 'Submitted', value: stats.submitted },
    {
      icon: AlarmClock,
      label: 'Overdue',
      value: stats.overdue,
      alert: stats.overdue > 0,
    },
  ];

  return (
    <main className="dashboard">
      <QuickAdd
        placeholder="Quick add — type a task title and press Enter"
        ariaLabel="Quick add university task by title"
        onQuickAdd={onQuickAdd}
      />
      <section className="stats" aria-label="University task statistics">
        {statCards.map((stat) => (
          <article key={stat.label} className={`stat${stat.alert ? ' stat--alert' : ''}`}>
            <span className="stat__chip">
              <stat.icon size={18} />
            </span>
            <p className="stat__value">{stat.value}</p>
            <p className="stat__label">{stat.label}</p>
          </article>
        ))}
      </section>

      <section className="toolbar" aria-label="Search and filters">
        <label className="search">
          <Search size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search task, subject, notes…"
            aria-label="Search university tasks"
          />
          {query && (
            <button
              type="button"
              className="icon-btn search__clear"
              aria-label="Clear search"
              title="Clear search"
              onClick={() => setQuery('')}
            >
              <X size={16} />
            </button>
          )}
        </label>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as UniversityStatus | 'all')}
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          {UNIVERSITY_STATUSES.map((status) => (
            <option key={status} value={status}>
              {UNIVERSITY_STATUS_LABELS[status]}
            </option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as UniversityType | 'all')}
          aria-label="Filter by type"
        >
          <option value="all">All types</option>
          {UNIVERSITY_TYPES.map((type) => (
            <option key={type} value={type}>
              {UNIVERSITY_TYPE_LABELS[type]}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as UniversitySortKey)}
          aria-label="Sort university tasks"
        >
          {(Object.keys(UNIVERSITY_SORT_LABELS) as UniversitySortKey[]).map((key) => (
            <option key={key} value={key}>
              {UNIVERSITY_SORT_LABELS[key]}
            </option>
          ))}
        </select>
        <div className="view-toggle" role="group" aria-label="View mode">
          <button
            type="button"
            className={view === 'board' ? 'is-active' : ''}
            onClick={() => setView('board')}
            aria-pressed={view === 'board'}
          >
            <LayoutGrid size={15} /> Board
          </button>
          <button
            type="button"
            className={view === 'list' ? 'is-active' : ''}
            onClick={() => setView('list')}
            aria-pressed={view === 'list'}
          >
            <List size={15} /> List
          </button>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => onAdd('pending')}>
          <Plus size={16} /> Add task
        </button>
      </section>

      {loading ? (
        <div className="skeleton-grid skeleton-grid--university" aria-busy="true">
          <span className="sr-only">Loading your university tasks…</span>
          {UNIVERSITY_STATUSES.map((status) => (
            <div key={status} className="skeleton-col" aria-hidden="true">
              <div className="skeleton skeleton--head" />
              <div className="skeleton skeleton--card" />
              <div className="skeleton skeleton--card" />
            </div>
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="empty">
          <span className="empty__icon">
            {tasks.length === 0 ? <Inbox size={30} /> : <SearchX size={30} />}
          </span>
          <h2>{tasks.length === 0 ? 'No university tasks yet' : 'No matches found'}</h2>
          <p>
            {tasks.length === 0
              ? 'Add your first Moellim assignment, lab or test and track it from pending to submitted.'
              : 'Nothing matches those filters. Try a different search or clear them all.'}
          </p>
          {tasks.length === 0 ? (
            <button type="button" className="btn btn--primary" onClick={() => onAdd('pending')}>
              <Plus size={16} /> Add task
            </button>
          ) : (
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                setQuery('');
                setStatusFilter('all');
                setTypeFilter('all');
              }}
            >
              <X size={16} /> Clear search & filters
            </button>
          )}
        </div>
      ) : view === 'board' ? (
        <section className="board board--university" aria-label="University tasks board">
          {UNIVERSITY_STATUSES.map((status) => {
            const column = visible.filter((t) => t.status === status);
            return (
              <div
                key={status}
                className={`column column--uni-${status}${dragOver === status ? ' is-dragover' : ''}`}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragOver(status);
                }}
                onDragLeave={() => setDragOver((prev) => (prev === status ? null : prev))}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragOver(null);
                  const id = event.dataTransfer.getData('text/plain');
                  if (id) onMove(id, status);
                }}
              >
                <header className="column__head">
                  <h2>{UNIVERSITY_STATUS_LABELS[status]}</h2>
                  <span className="column__count">{column.length}</span>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Add to ${UNIVERSITY_STATUS_LABELS[status]}`}
            title={`Add to ${UNIVERSITY_STATUS_LABELS[status]}`}
                    onClick={() => onAdd(status)}
                  >
                    <Plus size={15} />
                  </button>
                </header>
                <div className="column__cards">
                  {column.map((task) => (
                    <UniversityTaskCard
                      key={task.id}
                      task={task}
                      onEdit={onEdit}
                      onDelete={onDelete}
                    />
                  ))}
                  {column.length === 0 && <p className="column__empty">Drop cards here</p>}
                </div>
              </div>
            );
          })}
        </section>
      ) : (
        <section className="list" aria-label="University tasks list">
          {visible.map((task) => {
            const state = deadlineState(task.deadline, task.status);
            return (
              <article key={task.id} className={`row row--uni-${task.status}`}>
                <div className="row__main">
                  <span className="card__avatar" aria-hidden="true">
                    {task.subject.trim().charAt(0).toUpperCase() || '?'}
                  </span>
                  <div className="row__text">
                    <h3>{task.title}</h3>
                    <p>
                      {task.subject} · {UNIVERSITY_TYPE_LABELS[task.type]}
                    </p>
                  </div>
                </div>
                <span className={`badge badge--uni-${task.status}`}>
                  {UNIVERSITY_STATUS_LABELS[task.status]}
                </span>
                <span className={`deadline deadline--${state}`}>
                  {task.deadline
                    ? state === 'overdue' || state === 'due-soon'
                      ? deadlineLabel(task.deadline)
                      : formatDate(task.deadline)
                    : 'No deadline'}
                </span>
                <div className="row__actions">
                  {task.status === 'pending' && (
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => onMove(task.id, 'done')}
                    >
                      <CheckCircle2 size={14} /> Done
                    </button>
                  )}
                  {task.status === 'done' && (
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => onMove(task.id, 'submitted')}
                    >
                      <Send size={14} /> Submitted
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => onEdit(task)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm btn--danger-text"
                    onClick={() => onDelete(task)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
