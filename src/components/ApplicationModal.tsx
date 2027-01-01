import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { Application, ApplicationDraft, Status, WorkType } from '../types';
import { STATUSES, STATUS_LABELS, WORK_TYPES, WORK_TYPE_LABELS } from '../types';
import { todayISO } from '../lib/dates';

interface Props {
  /** Null = adding a new application. */
  initial: Application | null;
  /** Status pre-selected when adding from a board column. */
  defaultStatus: Status;
  saving: boolean;
  onClose: () => void;
  onSave: (draft: ApplicationDraft) => void;
}

const EMPTY: ApplicationDraft = {
  company: '',
  role: '',
  location: 'Remote (Pakistan)',
  workType: 'remote',
  salary: '',
  link: '',
  deadline: '',
  appliedDate: '',
  status: 'wishlist',
  notes: '',
  contact: '',
};

export default function ApplicationModal({ initial, defaultStatus, saving, onClose, onSave }: Props) {
  const [draft, setDraft] = useState<ApplicationDraft>(() =>
    initial
      ? {
          company: initial.company,
          role: initial.role,
          location: initial.location,
          workType: initial.workType,
          salary: initial.salary,
          link: initial.link,
          deadline: initial.deadline,
          appliedDate: initial.appliedDate,
          status: initial.status,
          notes: initial.notes,
          contact: initial.contact,
        }
      : {
          ...EMPTY,
          status: defaultStatus,
          // Sensible default: adding straight into Applied etc. means
          // you applied today, unless you change it.
          appliedDate: defaultStatus !== 'wishlist' ? todayISO() : '',
        },
  );
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = <K extends keyof ApplicationDraft>(key: K, value: ApplicationDraft[K]) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  const handleStatus = (status: Status) => {
    setDraft((prev) => ({
      ...prev,
      status,
      // Moving past the wishlist means you applied — stamp today if empty.
      appliedDate:
        status !== 'wishlist' && !prev.appliedDate ? todayISO() : prev.appliedDate,
    }));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.company.trim() || !draft.role.trim()) {
      setError('Company and role are required.');
      return;
    }
    if (draft.link && !/^https?:\/\//i.test(draft.link.trim())) {
      setError('Listing link must start with http:// or https://');
      return;
    }
    onSave({
      ...draft,
      company: draft.company.trim(),
      role: draft.role.trim(),
      location: draft.location.trim(),
      salary: draft.salary.trim(),
      link: draft.link.trim(),
      notes: draft.notes.trim(),
      contact: draft.contact.trim(),
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={initial ? 'Edit application' : 'Add application'}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal__head">
          <h2>{initial ? 'Edit application' : 'Add application'}</h2>
          <button type="button" className="icon-btn" aria-label="Close"
            title="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        <form className="form" onSubmit={handleSubmit}>
          <div className="form__grid">
            <label className="field">
              <span>Company *</span>
              <input
                value={draft.company}
                onChange={(e) => set('company', e.target.value)}
                placeholder="e.g. PixelForge Studio"
                autoFocus
                required
              />
            </label>
            <label className="field">
              <span>Role *</span>
              <input
                value={draft.role}
                onChange={(e) => set('role', e.target.value)}
                placeholder="e.g. Frontend Developer Intern"
                required
              />
            </label>
            <label className="field">
              <span>Status</span>
              <select
                value={draft.status}
                onChange={(e) => handleStatus(e.target.value as Status)}
              >
                {STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Work type</span>
              <select
                value={draft.workType}
                onChange={(e) => set('workType', e.target.value as WorkType)}
              >
                {WORK_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {WORK_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Location <span className="field__optional">(optional)</span></span>
              <input
                value={draft.location}
                onChange={(e) => set('location', e.target.value)}
                placeholder="Remote (Pakistan)"
              />
            </label>
            <label className="field">
              <span>Salary / stipend <span className="field__optional">(optional)</span></span>
              <input
                value={draft.salary}
                onChange={(e) => set('salary', e.target.value)}
                placeholder="PKR 40,000/month"
              />
            </label>
            <label className="field">
              <span>Deadline <span className="field__optional">(optional)</span></span>
              <input
                type="date"
                value={draft.deadline}
                onChange={(e) => set('deadline', e.target.value)}
              />
            </label>
            <label className="field">
              <span>Applied date <span className="field__optional">(optional)</span></span>
              <input
                type="date"
                value={draft.appliedDate}
                onChange={(e) => set('appliedDate', e.target.value)}
              />
            </label>
            <label className="field field--wide">
              <span>Listing link <span className="field__optional">(optional)</span></span>
              <input
                type="url"
                value={draft.link}
                onChange={(e) => set('link', e.target.value)}
                placeholder="https://…"
              />
            </label>
            <label className="field field--wide">
              <span>Contact <span className="field__optional">(optional)</span></span>
              <input
                value={draft.contact}
                onChange={(e) => set('contact', e.target.value)}
                placeholder="hr@company.com or recruiter name"
              />
            </label>
            <label className="field field--wide">
              <span>Notes <span className="field__optional">(optional)</span></span>
              <textarea
                rows={3}
                value={draft.notes}
                onChange={(e) => set('notes', e.target.value)}
                placeholder="Referral, follow-up date, interview prep, anything worth remembering…"
              />
            </label>
          </div>

          {error && <p className="form__error">{error}</p>}

          <footer className="form__actions">
            <button type="button" className="btn btn--ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving ? 'Saving…' : initial ? 'Save changes' : 'Add application'}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
