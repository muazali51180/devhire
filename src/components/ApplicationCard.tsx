import {
  AlarmClock,
  Banknote,
  CalendarCheck,
  ExternalLink,
  MapPin,
  Pencil,
  Trash2,
  UserRound,
} from 'lucide-react';
import type { Application } from '../types';
import { WORK_TYPE_LABELS } from '../types';
import { deadlineLabel, deadlineState, formatDate } from '../lib/dates';

interface Props {
  application: Application;
  onEdit: (application: Application) => void;
  onDelete: (application: Application) => void;
  onDragStart: (id: string) => void;
}

export default function ApplicationCard({ application, onEdit, onDelete, onDragStart }: Props) {
  const state = deadlineState(application.deadline, application.status);

  return (
    <article
      className={`card card--${application.status}`}
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData('text/plain', application.id);
        event.dataTransfer.effectAllowed = 'move';
        onDragStart(application.id);
      }}
    >
      <header className="card__head">
        <div>
          <h3 className="card__company">{application.company}</h3>
          <p className="card__role">{application.role}</p>
        </div>
        <div className="card__actions">
          <button
            type="button"
            className="icon-btn"
            aria-label={`Edit ${application.company}`}
            onClick={() => onEdit(application)}
          >
            <Pencil size={15} />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--danger"
            aria-label={`Delete ${application.company}`}
            onClick={() => onDelete(application)}
          >
            <Trash2 size={15} />
          </button>
        </div>
      </header>

      <ul className="card__meta">
        <li>
          <MapPin size={13} /> {application.location || '—'} ·{' '}
          {WORK_TYPE_LABELS[application.workType]}
        </li>
        {application.salary && (
          <li>
            <Banknote size={13} /> {application.salary}
          </li>
        )}
        {application.appliedDate && (
          <li>
            <CalendarCheck size={13} /> Applied {formatDate(application.appliedDate)}
          </li>
        )}
        {application.contact && (
          <li>
            <UserRound size={13} /> {application.contact}
          </li>
        )}
      </ul>

      {application.notes && <p className="card__notes">{application.notes}</p>}

      <footer className="card__foot">
        {application.deadline ? (
          <span className={`deadline deadline--${state}`}>
            <AlarmClock size={13} />
            {state === 'overdue' || state === 'due-soon'
              ? deadlineLabel(application.deadline)
              : `Deadline ${formatDate(application.deadline)}`}
          </span>
        ) : (
          <span className="deadline deadline--none">No deadline</span>
        )}
        {application.link && (
          <a
            className="card__link"
            href={application.link}
            target="_blank"
            rel="noreferrer"
            onClick={(event) => event.stopPropagation()}
          >
            Listing <ExternalLink size={12} />
          </a>
        )}
      </footer>
    </article>
  );
}
