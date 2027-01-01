import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BriefcaseBusiness,
  CheckCircle2,
  Download,
  GraduationCap,
  LogIn,
  LogOut,
  MailCheck,
  Moon,
  RotateCcw,
  Trash2,
  Sun,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import type {
  Application,
  ApplicationDraft,
  Status,
  UniversityStatus,
  UniversityTask,
  UniversityTaskDraft,
} from './types';
import { STATUS_LABELS, UNIVERSITY_STATUS_LABELS } from './types';
import {
  authCallbackIntent,
  clearAuthCallbackFromUrl,
  isSupabaseConfigured,
  supabase,
} from './lib/supabase';
import {
  DemoStore,
  DemoUniversityStore,
  SupabaseStore,
  SupabaseUniversityStore,
  type ApplicationStore,
  type UniversityTaskStore,
} from './lib/store';
import Landing from './components/Landing';
import Dashboard from './components/Dashboard';
import UniversityDashboard from './components/UniversityDashboard';
import ApplicationModal from './components/ApplicationModal';
import UniversityTaskModal from './components/UniversityTaskModal';
import AuthModal from './components/AuthModal';
import TodayStrip, { countByFilter, type DeadlineFilter } from './components/TodayStrip';

type Mode = 'landing' | 'demo' | 'account';
type Section = 'applications' | 'university';

/** Chromium's install prompt event (not in the standard TS DOM lib yet). */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function App() {
  const [mode, setMode] = useState<Mode>('landing');
  const [section, setSection] = useState<Section>('applications');
  const [deadlineFilter, setDeadlineFilter] = useState<DeadlineFilter | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [tasks, setTasks] = useState<UniversityTask[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [authOpen, setAuthOpen] = useState(false);
  const [authInitialView, setAuthInitialView] = useState<'password' | 'forgot'>(
    'password',
  );
  // Arrived from a password-reset email link: open "Set a new password"
  // immediately, based on the URL captured before supabase-js consumed
  // it. Relying only on the PASSWORD_RECOVERY event left users on the
  // home page with no reset screen when the link was expired/used
  // (error params, no event) or the event raced listener registration.
  const [recoveryOpen, setRecoveryOpen] = useState(
    authCallbackIntent?.kind === 'recovery',
  );
  const [authLinkExpired, setAuthLinkExpired] = useState(
    authCallbackIntent?.kind === 'error',
  );
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  // Destructive actions always confirm first (HCI: error prevention),
  // with the item named so the user knows exactly what will go.
  const [deleteConfirm, setDeleteConfirm] = useState<{
    title: string;
    body: string;
    onConfirm: () => void;
  } | null>(null);
  const [modal, setModal] = useState<{
    initial: Application | null;
    defaultStatus: Status;
  } | null>(null);
  const [taskModal, setTaskModal] = useState<{
    initial: UniversityTask | null;
    defaultStatus: UniversityStatus;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [liveConnected, setLiveConnected] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimer = useRef<number | undefined>(undefined);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('devhire.theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const [accent, setAccent] = useState<'green' | 'blue' | 'purple'>(() => {
    const saved = localStorage.getItem('devhire.accent');
    return saved === 'blue' || saved === 'purple' ? saved : 'green';
  });
  const [nameInput, setNameInput] = useState('');
  const [nameDismissed, setNameDismissed] = useState(
    () => localStorage.getItem('devhire.namePromptDismissed') === '1',
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('devhire.theme', theme);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#070d12' : '#f6faf7');
  }, [theme]);

  useEffect(() => {
    if (!signOutConfirmOpen && !deleteConfirm) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSignOutConfirmOpen(false);
        setDeleteConfirm(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [signOutConfirmOpen, deleteConfirm]);

  useEffect(() => {
    document.documentElement.dataset.accent = accent;
    localStorage.setItem('devhire.accent', accent);
  }, [accent]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 3200);
  }, []);

  const demoStore = useMemo(() => new DemoStore(), []);
  const demoTaskStore = useMemo(() => new DemoUniversityStore(), []);
  const storeRef = useRef<ApplicationStore>(demoStore);
  const taskStoreRef = useRef<UniversityTaskStore>(demoTaskStore);

  const loadAll = useCallback(
    async (store: ApplicationStore, taskStore: UniversityTaskStore) => {
      setLoading(true);
      setError('');
      try {
        // allSettled: if university_tasks does not exist yet (frontend
        // deployed before the SQL was run), applications must still load.
        const [appsResult, tasksResult] = await Promise.allSettled([
          store.list(),
          taskStore.list(),
        ]);
        if (appsResult.status === 'fulfilled') setApplications(appsResult.value);
        if (tasksResult.status === 'fulfilled') setTasks(tasksResult.value);
        const failed = [appsResult, tasksResult].find(
          (r): r is PromiseRejectedResult => r.status === 'rejected',
        );
        if (failed) {
          setError(
            failed.reason instanceof Error
              ? failed.reason.message
              : 'Could not load your data.',
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const reloadApplications = useCallback(async () => {
    try {
      setApplications(await storeRef.current.list());
    } catch {
      // Keep the optimistic state; the error banner already explains.
    }
  }, []);

  const reloadTasks = useCallback(async () => {
    try {
      setTasks(await taskStoreRef.current.list());
    } catch {
      // Keep the optimistic state; the error banner already explains.
    }
  }, []);

  const openAuth = useCallback((view: 'password' | 'forgot' = 'password') => {
    setAuthInitialView(view);
    setAuthOpen(true);
  }, []);

  // Restore a persisted Supabase session (email OTP sign-in).
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        setUser(data.session.user);
      } else if (authCallbackIntent?.kind === 'code') {
        // PKCE callback (?code=…) produced no session: the email link
        // was expired or already used. Say so instead of silently
        // landing on the home page.
        setAuthLinkExpired(true);
        clearAuthCallbackFromUrl();
      }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      // Arrived from a "Forgot password" email link: let them set a new
      // password right away instead of silently signing them in. (The
      // URL-intent check above already opened it for implicit links;
      // this covers PKCE, where only the event knows it was recovery.)
      if (event === 'PASSWORD_RECOVERY') {
        setAuthLinkExpired(false);
        setRecoveryOpen(true);
      }
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  // PWA install: capture the browser's prompt so we can offer one-tap
  // install. Hidden entirely when the browser never offers it (iOS uses
  // Share → Add to Home Screen instead; the manifest covers that).
  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const installApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') setInstallPrompt(null);
  };

  // Signed in → account mode with the Supabase stores. Signed out → demo.
  useEffect(() => {
    if (user) {
      const store = new SupabaseStore(user.id);
      const taskStore = new SupabaseUniversityStore(user.id);
      storeRef.current = store;
      taskStoreRef.current = taskStore;
      setMode('account');
      setAuthOpen(false);
      void loadAll(store, taskStore);
    } else if (mode === 'account') {
      storeRef.current = demoStore;
      taskStoreRef.current = demoTaskStore;
      setMode('landing');
      setApplications([]);
      setTasks([]);
    }
    // `mode` is intentionally not a dependency: this reacts to auth changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, demoStore, demoTaskStore, loadAll]);

  /* ------------------------- Realtime live updates ------------------------ */
  // In account mode, listen for changes to this user's rows (e.g. Muse adds
  // a Moellim task, or the user edits on another device) and reload just
  // that section — debounced, and deferred while a modal is open or a card
  // is being dragged so the UI never jumps under the user's hands.
  const modalOpenRef = useRef(false);
  modalOpenRef.current = modal !== null || taskModal !== null;
  const draggingRef = useRef(false);
  const pendingReloadRef = useRef<{ applications: boolean; tasks: boolean }>({
    applications: false,
    tasks: false,
  });
  const reloadTimersRef = useRef<{ applications?: number; tasks?: number }>({});

  const flushPendingReloads = useCallback(() => {
    if (modalOpenRef.current || draggingRef.current) return;
    const pending = pendingReloadRef.current;
    if (pending.applications) {
      pending.applications = false;
      void reloadApplications();
    }
    if (pending.tasks) {
      pending.tasks = false;
      void reloadTasks();
    }
  }, [reloadApplications, reloadTasks]);

  const scheduleReload = useCallback(
    (which: 'applications' | 'tasks') => {
      window.clearTimeout(reloadTimersRef.current[which]);
      reloadTimersRef.current[which] = window.setTimeout(() => {
        pendingReloadRef.current[which] = true;
        flushPendingReloads();
      }, 400);
    },
    [flushPendingReloads],
  );

  // Flush deferred reloads when a modal closes.
  useEffect(() => {
    if (!modal && !taskModal) flushPendingReloads();
  }, [modal, taskModal, flushPendingReloads]);

  useEffect(() => {
    const onDragStart = () => {
      draggingRef.current = true;
    };
    const onDragEnd = () => {
      draggingRef.current = false;
      flushPendingReloads();
    };
    document.addEventListener('dragstart', onDragStart);
    document.addEventListener('dragend', onDragEnd);
    document.addEventListener('drop', onDragEnd);
    return () => {
      document.removeEventListener('dragstart', onDragStart);
      document.removeEventListener('dragend', onDragEnd);
      document.removeEventListener('drop', onDragEnd);
    };
  }, [flushPendingReloads]);

  useEffect(() => {
    if (!supabase || !user) {
      setLiveConnected(false);
      return;
    }
    const client = supabase;
    const channel = client
      .channel(`devhire-live-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'applications',
          filter: `owner_id=eq.${user.id}`,
        },
        () => scheduleReload('applications'),
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'university_tasks',
          filter: `owner_id=eq.${user.id}`,
        },
        () => scheduleReload('tasks'),
      )
      .subscribe((status) => {
        // Errors are silent: the app works fine without realtime.
        setLiveConnected(status === 'SUBSCRIBED');
      });
    return () => {
      setLiveConnected(false);
      window.clearTimeout(reloadTimersRef.current.applications);
      window.clearTimeout(reloadTimersRef.current.tasks);
      pendingReloadRef.current = { applications: false, tasks: false };
      void client.removeChannel(channel);
    };
  }, [user, scheduleReload]);

  const enterDemo = () => {
    storeRef.current = demoStore;
    taskStoreRef.current = demoTaskStore;
    setMode('demo');
    void loadAll(demoStore, demoTaskStore);
  };

  const resetDemo = () => {
    localStorage.removeItem('devhire.demo.applications.v1');
    localStorage.removeItem('devhire.demo.universityTasks.v1');
    void loadAll(demoStore, demoTaskStore);
    showToast('Demo data reset');
  };

  /* ---------------------------- Applications ---------------------------- */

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

  /** Quick add: company name only, sensible defaults, edit details later. */
  const handleQuickAddApplication = async (company: string) => {
    setError('');
    try {
      const created = await storeRef.current.create({
        company,
        role: 'Developer Intern',
        location: 'Remote (Pakistan)',
        workType: 'remote',
        salary: '',
        link: '',
        deadline: '',
        appliedDate: '',
        status: 'wishlist',
        notes: '',
        contact: '',
      });
      setApplications((prev) => [created, ...prev]);
      showToast(`${company} added to Wishlist — tap Edit to add details`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the application.');
    }
  };

  const handleDelete = (application: Application) => {
    setDeleteConfirm({
      title: `Delete ${application.company}?`,
      body: `The ${application.role} application at ${application.company} will be removed permanently. This cannot be undone.`,
      onConfirm: () => void performDelete(application),
    });
  };

  const performDelete = async (application: Application) => {
    setApplications((prev) => prev.filter((a) => a.id !== application.id));
    try {
      await storeRef.current.remove(application.id);
      showToast(`${application.company} deleted`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the application.');
      void reloadApplications();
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
      void reloadApplications();
    }
  };

  /* ----------------------------- University ----------------------------- */

  const handleSaveTask = async (draft: UniversityTaskDraft) => {
    setSaving(true);
    setError('');
    try {
      if (taskModal?.initial) {
        const updated = await taskStoreRef.current.update(taskModal.initial.id, draft);
        setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      } else {
        const created = await taskStoreRef.current.create(draft);
        setTasks((prev) => [created, ...prev]);
      }
      setTaskModal(null);
      showToast(
        taskModal?.initial
          ? 'Task updated'
          : `Task added to ${UNIVERSITY_STATUS_LABELS[draft.status]}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the task.');
    } finally {
      setSaving(false);
    }
  };

  /** Quick add: task title only, sensible defaults, edit details later. */
  const handleQuickAddTask = async (title: string) => {
    setError('');
    try {
      const created = await taskStoreRef.current.create({
        title,
        subject: 'General',
        type: 'assignment',
        deadline: '',
        status: 'pending',
        notes: '',
        link: '',
      });
      setTasks((prev) => [created, ...prev]);
      showToast('Task added to Pending — tap Edit to add subject & deadline');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the task.');
    }
  };

  const handleDeleteTask = (task: UniversityTask) => {
    setDeleteConfirm({
      title: 'Delete this task?',
      body: `"${task.title}" will be removed permanently. This cannot be undone.`,
      onConfirm: () => void performDeleteTask(task),
    });
  };

  const performDeleteTask = async (task: UniversityTask) => {
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
    try {
      await taskStoreRef.current.remove(task.id);
      showToast('Task deleted');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the task.');
      void reloadTasks();
    }
  };

  const handleMoveTask = async (id: string, status: UniversityStatus) => {
    const target = tasks.find((t) => t.id === id);
    if (!target || target.status === status) return;
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)));
    try {
      await taskStoreRef.current.setStatus(id, status);
      showToast(`Task moved to ${UNIVERSITY_STATUS_LABELS[status]}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not move the task.');
      void reloadTasks();
    }
  };

  /* ------------------------------- Shared ------------------------------- */

  const handleTodaySelect = (filter: DeadlineFilter | null) => {
    setDeadlineFilter(filter);
    if (!filter) return;
    // Jump to the section that actually has matching items, if this one
    // has none — one tap should land on the work, not an empty board.
    const counts = countByFilter(applications, tasks, filter);
    if (section === 'applications' && counts.applications === 0 && counts.tasks > 0) {
      setSection('university');
    } else if (section === 'university' && counts.tasks === 0 && counts.applications > 0) {
      setSection('applications');
    }
  };

  const fullName =
    typeof user?.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name.trim()
      : '';
  const firstName = fullName.split(/\s+/)[0] || '';
  const initials = fullName
    ? fullName.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')
    : (user?.email?.[0]?.toUpperCase() ?? 'D');

  const saveName = async () => {
    const name = nameInput.trim();
    if (!name || !supabase) return;
    const { data, error: err } = await supabase.auth.updateUser({
      data: { full_name: name },
    });
    if (err) {
      setError(err.message);
      return;
    }
    if (data.user) setUser(data.user);
    showToast(`Nice to meet you, ${name.split(/\s+/)[0]}`);
  };

  const signOut = async () => {
    setSignOutConfirmOpen(false);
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
          <span className="accent-picker" role="group" aria-label="Accent colour">
            {(['green', 'blue', 'purple'] as const).map((a) => (
              <button
                key={a}
                type="button"
                className={`a-${a}${accent === a ? ' is-active' : ''}`}
                aria-label={`${a} accent colour`}
                title={`${a[0].toUpperCase()}${a.slice(1)} accent colour`}
                aria-pressed={accent === a}
                onClick={() => setAccent(a)}
              />
            ))}
          </span>
          <span className="theme-toggle" role="group" aria-label="Theme">
            <button
              type="button"
              className={theme === 'light' ? 'is-active' : ''}
              aria-label="Light theme"
              title="Light theme"
              aria-pressed={theme === 'light'}
              onClick={() => setTheme('light')}
            >
              <Sun size={16} />
            </button>
            <button
              type="button"
              className={theme === 'dark' ? 'is-active' : ''}
              aria-label="Dark theme"
              title="Dark theme"
              aria-pressed={theme === 'dark'}
              onClick={() => setTheme('dark')}
            >
              <Moon size={16} />
            </button>
          </span>
          {installPrompt && (
            <button type="button" className="btn btn--ghost btn--sm" onClick={installApp}>
              <Download size={14} /> Install app
            </button>
          )}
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
              {liveConnected && (
                <span
                  className="mode-pill mode-pill--live"
                  title="Live updates on — changes from other devices appear automatically"
                >
                  <span className="live-dot" aria-hidden="true" /> Live
                </span>
              )}
              <span
                className="mode-pill mode-pill--reminders"
                title="We email you at 9:00 AM PKT the day before an application or university deadline"
              >
                <MailCheck size={13} /> Email reminders on
              </span>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setSignOutConfirmOpen(true)}
              >
                <LogOut size={14} /> Sign out
              </button>
            </>
          )}
          {mode !== 'account' && isSupabaseConfigured && (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => openAuth()}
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
        <Landing onTryDemo={enterDemo} onSignIn={() => openAuth()} />
      ) : (
        <>
          <div className="greeting">
            <span className="greeting__avatar" aria-hidden="true">{initials}</span>
            <div>
              <h1>{firstName ? `Welcome back, ${firstName}` : 'Welcome back'}</h1>
              <p>Stay productive. Complete your goals.</p>
            </div>
          </div>
          {mode === 'account' && user && !fullName && !nameDismissed && (
            <div className="name-banner">
              <p>Add your name so DevHire can greet you properly.</p>
              <input
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Your full name"
                autoComplete="name"
                aria-label="Your full name"
              />
              <button type="button" className="btn btn--primary btn--sm" onClick={() => void saveName()}>
                Save name
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  localStorage.setItem('devhire.namePromptDismissed', '1');
                  setNameDismissed(true);
                }}
              >
                Later
              </button>
            </div>
          )}
          <div className="section-switcher" role="tablist" aria-label="Section">
            <button
              type="button"
              role="tab"
              aria-selected={section === 'applications'}
              className={section === 'applications' ? 'is-active' : ''}
              onClick={() => setSection('applications')}
            >
              <BriefcaseBusiness size={16} /> Applications
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={section === 'university'}
              className={section === 'university' ? 'is-active' : ''}
              onClick={() => setSection('university')}
            >
              <GraduationCap size={16} /> University
            </button>
          </div>

          <TodayStrip
            applications={applications}
            tasks={tasks}
            active={deadlineFilter}
            onSelect={handleTodaySelect}
          />

          {section === 'applications' ? (
            <Dashboard
              applications={applications}
              loading={loading}
              onAdd={(status) => setModal({ initial: null, defaultStatus: status })}
              onEdit={(application) =>
                setModal({ initial: application, defaultStatus: application.status })
              }
              onDelete={handleDelete}
              onMove={handleMove}
              onQuickAdd={handleQuickAddApplication}
              deadlineFilter={deadlineFilter}
            />
          ) : (
            <UniversityDashboard
              tasks={tasks}
              loading={loading}
              onAdd={(status) => setTaskModal({ initial: null, defaultStatus: status })}
              onEdit={(task) =>
                setTaskModal({ initial: task, defaultStatus: task.status })
              }
              onDelete={handleDeleteTask}
              onMove={handleMoveTask}
              onQuickAdd={handleQuickAddTask}
              deadlineFilter={deadlineFilter}
            />
          )}
        </>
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
      {taskModal && (
        <UniversityTaskModal
          initial={taskModal.initial}
          defaultStatus={taskModal.defaultStatus}
          saving={saving}
          onClose={() => setTaskModal(null)}
          onSave={handleSaveTask}
        />
      )}
      {authOpen && (
        <AuthModal
          initialView={authInitialView}
          onClose={() => setAuthOpen(false)}
        />
      )}
      {recoveryOpen && (
        <AuthModal
          recovery
          onClose={() => {
            setRecoveryOpen(false);
            clearAuthCallbackFromUrl();
          }}
          onResetSuccess={() => {
            setRecoveryOpen(false);
            clearAuthCallbackFromUrl();
            showToast('Password updated — you are signed in. Welcome back!');
          }}
        />
      )}
      {authLinkExpired && !recoveryOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => {
            setAuthLinkExpired(false);
            clearAuthCallbackFromUrl();
          }}
        >
          <div
            className="modal modal--narrow confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-label="This reset link has expired"
            onClick={(event) => event.stopPropagation()}
          >
            <span className="confirm-dialog__icon" aria-hidden="true">
              <MailCheck size={24} />
            </span>
            <h2>This reset link has expired</h2>
            <p>
              Password reset links work only once and expire after 1 hour.
              Request a fresh link, then check your inbox or spam folder.
            </p>
            <footer className="form__actions">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => {
                  setAuthLinkExpired(false);
                  clearAuthCallbackFromUrl();
                }}
              >
                Close
              </button>
              <button
                type="button"
                className="btn btn--primary"
                autoFocus
                onClick={() => {
                  setAuthLinkExpired(false);
                  clearAuthCallbackFromUrl();
                  openAuth('forgot');
                }}
              >
                Request a new link
              </button>
            </footer>
          </div>
        </div>
      )}
      {signOutConfirmOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setSignOutConfirmOpen(false)}
        >
          <div
            className="modal modal--narrow confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-label="Sign out of DevHire?"
            onClick={(event) => event.stopPropagation()}
          >
            <span className="confirm-dialog__icon" aria-hidden="true">
              <LogOut size={24} />
            </span>
            <h2>Sign out of DevHire?</h2>
            <p>
              You will need your email and password to sign in again. Your
              applications and university tasks stay saved in your account.
            </p>
            <footer className="form__actions">
              <button
                type="button"
                className="btn btn--ghost"
                autoFocus
                onClick={() => setSignOutConfirmOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => void signOut()}
              >
                <LogOut size={15} /> Sign out
              </button>
            </footer>
          </div>
        </div>
      )}

      {deleteConfirm && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setDeleteConfirm(null)}
        >
          <div
            className="modal modal--narrow confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-label={deleteConfirm.title}
            onClick={(event) => event.stopPropagation()}
          >
            <span className="confirm-dialog__icon confirm-dialog__icon--danger" aria-hidden="true">
              <Trash2 size={24} />
            </span>
            <h2>{deleteConfirm.title}</h2>
            <p>{deleteConfirm.body}</p>
            <footer className="form__actions">
              <button
                type="button"
                className="btn btn--ghost"
                autoFocus
                onClick={() => setDeleteConfirm(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => {
                  const { onConfirm } = deleteConfirm;
                  setDeleteConfirm(null);
                  onConfirm();
                }}
              >
                <Trash2 size={15} /> Delete
              </button>
            </footer>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <CheckCircle2 size={17} /> {toast}
        </div>
      )}
    </div>
  );
}
