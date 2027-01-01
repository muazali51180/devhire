import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BriefcaseBusiness, CheckCircle2, LogIn, LogOut, MailCheck, RotateCcw } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import type { Application, ApplicationDraft, Status } from './types';
import { STATUS_LABELS } from './types';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { DemoStore, SupabaseStore, type ApplicationStore } from './lib/store';
import Landing from './components/Landing';
import Dashboard from './components/Dashboard';
import ApplicationModal from './components/ApplicationModal';
import AuthModal from './components/AuthModal';

type Mode = 'landing' | 'demo' | 'account';

export default function App() {
  const [mode, setMode] = useState<Mode>('landing');
  const [user, setUser] = useState<User | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [authOpen, setAuthOpen] = useState(false);
  const [modal, setModal] = useState<{
    initial: Application | null;
    defaultStatus: Status;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimer = useRef<number | undefined>(undefined);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 3200);
  }, []);

  const demoStore = useMemo(() => new DemoStore(), []);
  const storeRef = useRef<ApplicationStore>(demoStore);

  const loadApplications = useCallback(async (store: ApplicationStore) => {
    setLoading(true);
    setError('');
    try {
      setApplications(await store.list());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load applications.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Restore a persisted Supabase session (email OTP sign-in).
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) setUser(data.session.user);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  // Signed in → account mode with the Supabase store. Signed out → demo.
  useEffect(() => {
    if (user) {
      const store = new SupabaseStore(user.id);
      storeRef.current = store;
      setMode('account');
      setAuthOpen(false);
      void loadApplications(store);
    } else if (mode === 'account') {
      storeRef.current = demoStore;
      setMode('landing');
      setApplications([]);
    }
    // `mode` is intentionally not a dependency: this reacts to auth changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, demoStore, loadApplications]);

  const enterDemo = () => {
    storeRef.current = demoStore;
    setMode('demo');
    void loadApplications(demoStore);
  };

  const resetDemo = () => {
    localStorage.removeItem('devhire.demo.applications.v1');
    void loadApplications(demoStore);
    showToast('Demo data reset');
  };

  const handleSave = async (draft: ApplicationDraft) => {
    setSaving(true);
    setError('');
    try {
      if (modal?.initial) {
        const updated = await storeRef.current.update(modal.initial.id, draft);
        setApplications((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      } else {
        const created = await storeRef.current.create(draft);
        setApplications((prev) => [created, ...prev]);
      }
      setModal(null);
      showToast(
        modal?.initial
          ? `${draft.company} updated`
          : `${draft.company} added to ${STATUS_LABELS[draft.status]}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the application.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (application: Application) => {
    const confirmed = window.confirm(
      `Delete the ${application.role} application at ${application.company}?`,
    );
    if (!confirmed) return;
    setApplications((prev) => prev.filter((a) => a.id !== application.id));
    try {
      await storeRef.current.remove(application.id);
      showToast(`${application.company} deleted`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the application.');
      void loadApplications(storeRef.current);
    }
  };

  const handleMove = async (id: string, status: Status) => {
    const target = applications.find((a) => a.id === id);
    if (!target || target.status === status) return;
    // Optimistic: the card lands immediately, the store catches up.
    setApplications((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status } : a)),
    );
    try {
      await storeRef.current.setStatus(id, status);
      showToast(`${target.company} moved to ${STATUS_LABELS[status]}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not move the application.');
      void loadApplications(storeRef.current);
    }
  };

  const signOut = async () => {
    await supabase?.auth.signOut();
  };

  return (
    <div className="app">
      <header className="topbar">
        <button
          type="button"
          className="brand"
          onClick={() => setMode(user ? 'account' : 'landing')}
          aria-label="DevHire home"
        >
          <BriefcaseBusiness size={22} />
          <span>
            Dev<em>Hire</em>
          </span>
        </button>

        <nav className="topbar__actions">
          {mode === 'demo' && (
            <>
              <span className="mode-pill">Demo mode — sample data, saved on this device</span>
              <button type="button" className="btn btn--ghost btn--sm" onClick={resetDemo}>
                <RotateCcw size={14} /> Reset demo
              </button>
            </>
          )}
          {mode === 'account' && user && (
            <>
              <span className="mode-pill">{user.email}</span>
              <span
                className="mode-pill mode-pill--reminders"
                title="We email you at 9:00 AM PKT the day before a wishlist/applied deadline"
              >
                <MailCheck size={13} /> Email reminders on
              </span>
              <button type="button" className="btn btn--ghost btn--sm" onClick={signOut}>
                <LogOut size={14} /> Sign out
              </button>
            </>
          )}
          {mode !== 'account' && isSupabaseConfigured && (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setAuthOpen(true)}
            >
              <LogIn size={14} /> Sign in
            </button>
          )}
        </nav>
      </header>

      {error && (
        <p className="app-error" role="alert">
          {error}
        </p>
      )}

      {mode === 'landing' ? (
        <Landing onTryDemo={enterDemo} onSignIn={() => setAuthOpen(true)} />
      ) : (
        <Dashboard
          applications={applications}
          loading={loading}
          onAdd={(status) => setModal({ initial: null, defaultStatus: status })}
          onEdit={(application) =>
            setModal({ initial: application, defaultStatus: application.status })
          }
          onDelete={handleDelete}
          onMove={handleMove}
        />
      )}

      {modal && (
        <ApplicationModal
          initial={modal.initial}
          defaultStatus={modal.defaultStatus}
          saving={saving}
          onClose={() => setModal(null)}
          onSave={handleSave}
        />
      )}
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <CheckCircle2 size={17} /> {toast}
        </div>
      )}
    </div>
  );
}
