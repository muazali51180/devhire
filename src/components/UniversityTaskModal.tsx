import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type {
  UniversityStatus,
  UniversityTask,
  UniversityTaskDraft,
  UniversityType,
} from '../types';
import { todayISO } from '../lib/dates';
import {
  UNIVERSITY_STATUSES,
  UNIVERSITY_STATUS_LABELS,
  UNIVERSITY_TYPES,
  UNIVERSITY_TYPE_LABELS,
} from '../types';

interface Props {
  /** Null = adding a new task. */
  initial: UniversityTask | null;
  /** Status pre-selected when adding from a board column. */
  defaultStatus: UniversityStatus;
  saving: boolean;
  onClose: () => void;
  onSave: (draft: UniversityTaskDraft) => void;
}

const EMPTY: UniversityTaskDraft = {
  title: '',
  subject: '',
  type: 'assignment',
  deadline: '',
  status: 'pending',
  notes: '',
  link: '',
};

export default function UniversityTaskModal({
  initial,
  defaultStatus,
  saving,
  onClose,
  onSave,
}: Props) {
  const [draft, setDraft] = useState<UniversityTaskDraft>(() =>
    initial
      ? {
          title: initial.title,
          subject: initial.subject,
          type: initial.type,
          deadline: initial.deadline,
          status: initial.status,
          notes: initial.notes,
          link: initial.link,
        }
      : { ...EMPTY, status: defaultStatus, deadline: todayISO() },
  );
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = <K extends keyof UniversityTaskDraft>(key: K, value: UniversityTaskDraft[K]) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.title.trim() || !draft.subject.trim()) {
      setError('Title and subject are required.');
      return;
    }
    if (draft.link && !/^https?:\/\//i.test(draft.link.trim())) {
      setError('Link must start with http:// or https://');
      return;
    }
    onSave({
      ...draft,
      title: draft.title.trim(),
      subject: draft.subject.trim(),
      notes: draft.notes.trim(),
      link: draft.link.trim(),
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={initial ? 'Edit university task' : 'Add university task'}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal__head">
          <h2>{initial ? 'Edit task' : 'Add task'}</h2>
          <button type="button" className="icon-btn" aria-label="Close"
            title="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        <form className="form" onSubmit={handleSubmit}>
          <div className="form__grid">
            <label className="field field--wide">
              <span>Title *</span>
              <input
                value={draft.title}
                onChange={(e) => set('title', e.target.value)}
                placeholder="e.g. Lab Task 07 — CI pipeline report"
                autoFocus
                required
              />
            </label>
            <label className="field">
              <span>Subject / course *</span>
              <input
                value={draft.subject}
                onChange={(e) => set('subject', e.target.value)}
                placeholder="e.g. DevOps and SRE"
                required
              />
            </label>
            <label className="field">
              <span>Type</span>
              <select
                value={draft.type}
                onChange={(e) => set('type', e.target.value as UniversityType)}
              >
                {UNIVERSITY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {UNIVERSITY_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Status</span>
              <select
                value={draft.status}
                onChange={(e) => set('status', e.target.value as UniversityStatus)}
              >
                {UNIVERSITY_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {UNIVERSITY_STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Deadline <span className="field__optional">(optional)</span></span>
              <input
                type="date"
                value={draft.deadline}
                onChange={(e) => set('deadline', e.target.value)}
              />
            </label>
            <label className="field field--wide">
              <span>Moellim link <span className="field__optional">(optional)</span></span>
              <input
                type="url"
                value={draft.link}
                onChange={(e) => set('link', e.target.value)}
                placeholder="https://moellim.riphah.edu.pk/…"
              />
            </label>
            <label className="field field--wide">
              <span>Notes <span className="field__optional">(optional)</span></span>
              <textarea
                rows={3}
                value={draft.notes}
                onChange={(e) => set('notes', e.target.value)}
                placeholder="Screenshots to attach, viva prep, teacher instructions, anything worth remembering…"
              />
            </label>
          </div>

          {error && <p className="form__error">{error}</p>}

          <footer className="form__actions">
            <button type="button" className="btn btn--ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving ? 'Saving…' : initial ? 'Save changes' : 'Add task'}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
