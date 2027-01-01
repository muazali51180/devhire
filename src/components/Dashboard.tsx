import { useMemo, useState } from 'react';
import {
  AlarmClock,
  BriefcaseBusiness,
  LayoutGrid,
  List,
  MessagesSquare,
  Percent,
  Plus,
  Inbox,
  Search,
  SearchX,
  Trophy,
  X,
} from 'lucide-react';
import type { Application, SortKey, Status, WorkType } from '../types';
import { SORT_LABELS, STATUSES, STATUS_LABELS, WORK_TYPES, WORK_TYPE_LABELS } from '../types';
import { computeStats } from '../lib/stats';
import { daysUntil, deadlineLabel, deadlineState, formatDate } from '../lib/dates';
import ApplicationCard from './ApplicationCard';
import QuickAdd from './QuickAdd';
import type { DeadlineFilter } from './TodayStrip';

interface Props {
  applications: Application[];
  loading: boolean;
  onAdd: (status: Status) => void;
  onEdit: (application: Application) => void;
  onDelete: (application: Application) => void;
  onMove: (id: string, status: Status) => void;
  onQuickAdd: (company: string) => Promise<void>;
  deadlineFilter: DeadlineFilter | null;
}

type ViewMode = 'board' | 'list';

function sortApplications(applications: Application[], sort: SortKey): Application[] {
  const sorted = [...applications];
  switch (sort) {
    case 'deadline':
      // Soonest deadline first; applications without one go last.
      return sorted.sort((a, b) =>
        a.deadline && b.deadline
          ? a.deadline.localeCompare(b.deadline)
          : a.deadline
            ? -1
            : b.deadline
              ? 1
              : b.createdAt.localeCompare(a.createdAt),
      );
    case 'appliedDate':
      return sorted.sort((a, b) => (b.appliedDate || '').localeCompare(a.appliedDate || ''));
    case 'company':
      return sorted.sort((a, b) => a.company.localeCompare(b.company));
    case 'createdAt':
    default:
      return sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
}

export default function Dashboard({
  applications,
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
  const [statusFilter, setStatusFilter] = useState<Status | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<WorkType | 'all'>('all');
  const [sort, setSort] = useState<SortKey>('deadline');
  const [dragOver, setDragOver] = useState<Status | null>(null);

  const stats = useMemo(() => computeStats(applications), [applications]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = applications.filter((a) => {
      if (deadlineFilter) {
        if (!a.deadline || (a.status !== 'wishlist' && a.status !== 'applied')) return false;
        const days = daysUntil(a.deadline);
        if (deadlineFilter === 'today' && days !== 0) return false;
        if (deadlineFilter === 'tomorrow' && days !== 1) return false;
        if (deadlineFilter === 'overdue' && days >= 0) return false;
      }
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (typeFilter !== 'all' && a.workType !== typeFilter) return false;
      if (!needle) return true;
      return [a.company, a.role, a.location, a.notes, a.contact]
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });
    return sortApplications(filtered, sort);
  }, [applications, query, statusFilter, typeFilter, sort, deadlineFilter]);

  const statCards = [
    { icon: BriefcaseBusiness, label: 'Total applications', value: stats.total },
    { icon: MessagesSquare, label: 'Interviews', value: stats.interviews },
    { icon: Trophy, label: 'Offers', value: stats.offers },
    { icon: Percent, label: 'Response rate', value: `${stats.responseRate}%` },
    {
      icon: AlarmClock,
      label: 'Urgent deadlines',
      value: stats.urgentDeadlines,
      alert: stats.urgentDeadlines > 0,
    },
  ];

  return (
    <main className="dashboard">
      <QuickAdd
        placeholder="Quick add — type a company name and press Enter"
        ariaLabel="Quick add application by company name"
        onQuickAdd={onQuickAdd}
      />
      <section className="stats" aria-label="Application statistics">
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
            placeholder="Search company, role, notes…"
            aria-label="Search applications"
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
          onChange={(e) => setStatusFilter(e.target.value as Status | 'all')}
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABELS[status]}
            </option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as WorkType | 'all')}
          aria-label="Filter by work type"
        >
          <option value="all">All types</option>
          {WORK_TYPES.map((type) => (
            <option key={type} value={type}>
              {WORK_TYPE_LABELS[type]}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          aria-label="Sort applications"
        >
          {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
            <option key={key} value={key}>
              {SORT_LABELS[key]}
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
        <button type="button" className="btn btn--primary" onClick={() => onAdd('wishlist')}>
          <Plus size={16} /> Add application
        </button>
      </section>

      {loading ? (
        <div className="skeleton-grid" aria-busy="true">
          <span className="sr-only">Loading your applications…</span>
          {STATUSES.map((status) => (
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
            {applications.length === 0 ? <Inbox size={30} /> : <SearchX size={30} />}
          </span>
          <h2>
            {applications.length === 0 ? 'Your pipeline is empty' : 'No matches found'}
          </h2>
          <p>
            {applications.length === 0
              ? 'Add your first application and start tracking it from wishlist to offer.'
              : 'Nothing matches those filters. Try a different search or clear them all.'}
          </p>
          {applications.length === 0 ? (
            <button type="button" className="btn btn--primary" onClick={() => onAdd('wishlist')}>
              <Plus size={16} /> Add application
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
        <section className="board" aria-label="Applications board">
          {STATUSES.map((status) => {
            const column = visible.filter((a) => a.status === status);
            return (
              <div
                key={status}
                className={`column column--${status}${dragOver === status ? ' is-dragover' : ''}`}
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
                  <h2>{STATUS_LABELS[status]}</h2>
                  <span className="column__count">{column.length}</span>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Add to ${STATUS_LABELS[status]}`}
            title={`Add to ${STATUS_LABELS[status]}`}
                    onClick={() => onAdd(status)}
                  >
                    <Plus size={15} />
                  </button>
                </header>
                <div className="column__cards">
                  {column.map((application) => (
                    <ApplicationCard
                      key={application.id}
                      application={application}
                      onEdit={onEdit}
                      onDelete={onDelete}
                      onDragStart={() => undefined}
                    />
                  ))}
                  {column.length === 0 && <p className="column__empty">Drop cards here</p>}
                </div>
              </div>
            );
          })}
        </section>
      ) : (
        <section className="list" aria-label="Applications list">
          {visible.map((application) => {
            const state = deadlineState(application.deadline, application.status);
            return (
              <article key={application.id} className={`row row--${application.status}`}>
                <div className="row__main">
                  <span className="card__avatar" aria-hidden="true">
                    {application.company.trim().charAt(0).toUpperCase() || '?'}
                  </span>
                  <div className="row__text">
                  <h3>{application.company}</h3>
                  <p>
                    {application.role} · {application.location} ·{' '}
                    {WORK_TYPE_LABELS[application.workType]}
                    {application.salary ? ` · ${application.salary}` : ''}
                  </p>
                  </div>
                </div>
                <span className={`badge badge--${application.status}`}>
                  {STATUS_LABELS[application.status]}
                </span>
                <span className={`deadline deadline--${state}`}>
                  {application.deadline
                    ? state === 'overdue' || state === 'due-soon'
                      ? deadlineLabel(application.deadline)
                      : formatDate(application.deadline)
                    : 'No deadline'}
                </span>
                <div className="row__actions">
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => onEdit(application)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm btn--danger-text"
                    onClick={() => onDelete(application)}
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
