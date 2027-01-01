import { useState } from 'react';
import {
  AlarmClock,
  BookOpen,
  ExternalLink,
  FlaskConical,
  GraduationCap,
  ListTodo,
  Pencil,
  Shapes,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import type { UniversityTask, UniversityType } from '../types';
import { UNIVERSITY_TYPE_LABELS } from '../types';
import { deadlineLabel, deadlineState, formatDate } from '../lib/dates';

const TYPE_ICONS: Record<UniversityType, LucideIcon> = {
  assignment: BookOpen,
  lab: FlaskConical,
  activity: ListTodo,
  test: GraduationCap,
  other: Shapes,
};

interface Props {
  task: UniversityTask;
  onEdit: (task: UniversityTask) => void;
  onDelete: (task: UniversityTask) => void;
}

export default function UniversityTaskCard({ task, onEdit, onDelete }: Props) {
  const state = deadlineState(task.deadline, task.status);
  const [dragging, setDragging] = useState(false);
  const TypeIcon = TYPE_ICONS[task.type];

  return (
    <article
      className={`card card--uni-${task.status}${dragging ? ' is-dragging' : ''}`}
      draggable
      onDragEnd={() => setDragging(false)}
      onDragStart={(event) => {
        setDragging(true);
        event.dataTransfer.setData('text/plain', task.id);
        event.dataTransfer.effectAllowed = 'move';
      }}
    >
      <header className="card__head">
        <div className="card__title">
          <span className="card__avatar" aria-hidden="true">
            {task.subject.trim().charAt(0).toUpperCase() || '?'}
          </span>
          <div>
            <h3 className="card__company">{task.title}</h3>
            <p className="card__role">{task.subject}</p>
          </div>
        </div>
        <div className="card__actions">
          <button
            type="button"
            className="icon-btn"
            aria-label={`Edit ${task.title}`}
            title={`Edit ${task.title}`}
            onClick={() => onEdit(task)}
          >
            <Pencil size={15} />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--danger"
            aria-label={`Delete ${task.title}`}
            title={`Delete ${task.title}`}
            onClick={() => onDelete(task)}
          >
            <Trash2 size={15} />
          </button>
        </div>
      </header>

      <ul className="card__meta">
        <li>
          <TypeIcon size={13} /> <span>{UNIVERSITY_TYPE_LABELS[task.type]}</span>
        </li>
      </ul>

      {task.notes && (
        <p className="card__notes">
          <span>{task.notes}</span>
        </p>
      )}

      <footer className="card__foot">
        {task.deadline ? (
          <span className={`deadline deadline--${state}`}>
            <AlarmClock size={13} />
            {state === 'overdue' || state === 'due-soon'
              ? deadlineLabel(task.deadline)
              : `Deadline ${formatDate(task.deadline)}`}
          </span>
        ) : (
          <span className="deadline deadline--none">No deadline</span>
        )}
        {task.link && (
          <a
            className="card__link"
            href={task.link}
            target="_blank"
            rel="noreferrer"
            onClick={(event) => event.stopPropagation()}
          >
            Open <ExternalLink size={12} />
          </a>
        )}
      </footer>
    </article>
  );
}
