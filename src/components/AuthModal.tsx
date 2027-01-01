import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, MailCheck, X } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface Props {
  onClose: () => void;
  /** Opened from a password-recovery email link: set a new password. */
  recovery?: boolean;
  /** Which form to show first (e.g. straight to Forgot password). */
  initialView?: 'password' | 'forgot';
  /** Called after a successful password reset (toast + close in App). */
  onResetSuccess?: () => void;
}

const CODE_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 60;
const MIN_PASSWORD_LENGTH = 8;

type Mode = 'signin' | 'create';
type View = 'password' | 'code-email' | 'code' | 'forgot' | 'reset';

/** Turn Supabase auth errors into messages a user can act on. */
function friendlyError(
  message: string,
  context: 'send' | 'verify' | 'signin' | 'signup' | 'reset',
): string {
  const lower = message.toLowerCase();
  if (lower.includes('rate limit') || lower.includes('too many')) {
    return 'Too many attempts. Please wait a minute and try again.';
  }
  if (lower.includes('email not confirmed') || lower.includes('not confirmed')) {
    return 'Your email is not confirmed yet. Open the confirmation email we sent, then sign in.';
  }
  if (context === 'signin') {
    if (lower.includes('invalid login credentials') || lower.includes('invalid credentials')) {
      return 'Email or password is not correct. Check both and try again — or use "Forgot password" below.';
    }
  }
  if (context === 'signup') {
    if (lower.includes('already registered') || lower.includes('already exists') || lower.includes('user already')) {
      return 'An account with this email already exists. Sign in instead, or use "Forgot password".';
    }
    if (lower.includes('password') && (lower.includes('weak') || lower.includes('short') || lower.includes('least'))) {
      return `Password is too weak. Use at least ${MIN_PASSWORD_LENGTH} characters with a mix of letters and numbers.`;
    }
    if (lower.includes('invalid email') || lower.includes('unable to validate email')) {
      return 'That email address does not look valid. Check it and try again.';
    }
  }
  if (context === 'reset') {
    if (
      lower.includes('session') ||
      lower.includes('not authenticated') ||
      lower.includes('jwt') ||
      lower.includes('expired') ||
      lower.includes('invalid')
    ) {
      return 'This reset link has expired or was already used. Request a new link below and open the newest email.';
    }
    if (lower.includes('same') || lower.includes('different')) {
      return 'Your new password must be different from your old password.';
    }
    if (lower.includes('password') && (lower.includes('weak') || lower.includes('short') || lower.includes('least'))) {
      return `Password is too weak. Use at least ${MIN_PASSWORD_LENGTH} characters with a mix of letters and numbers.`;
    }
  }
  if (context === 'verify') {
    if (lower.includes('expired')) {
      return 'That code has expired. Tap "Resend code" to get a fresh one.';
    }
    if (lower.includes('invalid') || lower.includes('token')) {
      return 'That code is not correct. Check the 6 digits and try again.';
    }
  }
  return message;
}

/** Simple 0–4 password strength score for the hint meter. */
function passwordScore(password: string): number {
  if (!password) return 0;
  let score = 0;
  if (password.length >= MIN_PASSWORD_LENGTH) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;
  return Math.min(score, 4);
}

const STRENGTH_LABELS = ['', 'Weak', 'Okay', 'Good', 'Strong'];

/**
 * Email + password auth (Muaz's request): create account takes full name,
 * email and password; sign-in takes email + password. Forgot-password
 * sends a reset email, and the old 6-digit email code stays available as
 * a secondary option so accounts created before passwords existed (OTP
 * only) are never locked out.
 */
export default function AuthModal({
  onClose,
  recovery = false,
  initialView = 'password',
  onResetSuccess,
}: Props) {
  const [mode, setMode] = useState<Mode>('signin');
  const [view, setView] = useState<View>(recovery ? 'reset' : initialView);
  const [resetLinkDead, setResetLinkDead] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''));
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    if (view === 'code') inputRefs.current[0]?.focus();
  }, [view]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setView('password');
    setError('');
    setNotice('');
  };

  const validatePassword = (): boolean => {
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return false;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Type the same password in both boxes.');
      return false;
    }
    return true;
  };

  /* ------------------------- Email + password ------------------------ */

  const handleCreateAccount = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || busy) return;
    setError('');
    setNotice('');
    if (!validatePassword()) return;
    setBusy(true);
    const { data, error: authError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: name.trim() },
        emailRedirectTo: `${window.location.origin}${window.location.pathname}`,
      },
    });
    setBusy(false);
    if (authError) {
      setError(friendlyError(authError.message, 'signup'));
      return;
    }
    // With confirm-email ON, Supabase returns a user with no identities
    // when the email is already registered (to avoid leaking accounts).
    if (data.user && (data.user.identities?.length ?? 0) === 0) {
      setError(
        'An account with this email already exists. Sign in instead, or use "Forgot password".',
      );
      return;
    }
    if (data.session) {
      // Confirm-email OFF: signed in immediately; App switches to account.
      onClose();
      return;
    }
    // Confirm-email ON: must click the link in the inbox first.
    setMode('signin');
    setView('password');
    setPassword('');
    setConfirmPassword('');
    setNotice(
      'Account created. Confirmation link sent to your email — check your inbox or spam folder. Then sign in with your password.',
    );
  };

  const handleSignIn = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || busy) return;
    setError('');
    setNotice('');
    setBusy(true);
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setBusy(false);
    if (authError) {
      setError(friendlyError(authError.message, 'signin'));
      return;
    }
    onClose();
  };

  const handleForgot = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || busy) return;
    setError('');
    setNotice('');
    setBusy(true);
    const { error: authError } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      { redirectTo: `${window.location.origin}${window.location.pathname}` },
    );
    setBusy(false);
    if (authError) {
      setError(friendlyError(authError.message, 'reset'));
      return;
    }
    setNotice(
      'Reset link sent to your email — check your inbox or spam folder.',
    );
  };

  const handleResetPassword = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || busy) return;
    setError('');
    setNotice('');
    if (!validatePassword()) return;
    setBusy(true);
    // A reset link only works if it established a recovery session.
    // If it did not (expired, already used, or opened in a different
    // browser), updateUser would fail cryptically — check first and
    // offer a fresh link instead.
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      setBusy(false);
      setResetLinkDead(true);
      setError(
        'This reset link has expired or was already used. Request a new link below and open the newest email.',
      );
      return;
    }
    const { error: authError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (authError) {
      const message = friendlyError(authError.message, 'reset');
      if (message.startsWith('This reset link')) setResetLinkDead(true);
      setError(message);
      return;
    }
    if (onResetSuccess) {
      onResetSuccess();
      return;
    }
    setNotice('Password updated. You are signed in — welcome back!');
    window.setTimeout(onClose, 1200);
  };

  /* --------------------- Email code (secondary) ---------------------- */

  const sendCode = async (): Promise<boolean> => {
    if (!supabase) return false;
    setBusy(true);
    setError('');
    setNotice('');
    const { error: authError } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: false },
    });
    setBusy(false);
    if (authError) {
      const lower = authError.message.toLowerCase();
      setError(
        lower.includes('signups not allowed') || lower.includes('not found')
          ? 'No account found for this email. Create an account first.'
          : friendlyError(authError.message, 'send'),
      );
      return false;
    }
    setCooldown(RESEND_COOLDOWN_SECONDS);
    return true;
  };

  const handleCodeEmailSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (await sendCode()) {
      setDigits(Array(CODE_LENGTH).fill(''));
      setView('code');
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || busy) return;
    if (await sendCode()) {
      setDigits(Array(CODE_LENGTH).fill(''));
      setNotice('Code sent to your email — check your inbox or spam folder.');
      inputRefs.current[0]?.focus();
    }
  };

  const verify = async (code: string) => {
    if (!supabase || busy) return;
    setBusy(true);
    setError('');
    const { error: authError } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code,
      type: 'email',
    });
    setBusy(false);
    if (authError) {
      setError(friendlyError(authError.message, 'verify'));
      setDigits(Array(CODE_LENGTH).fill(''));
      inputRefs.current[0]?.focus();
    } else {
      onClose();
    }
  };

  const handleCodeSubmit = (event: FormEvent) => {
    event.preventDefault();
    const code = digits.join('');
    if (code.length === CODE_LENGTH) void verify(code);
  };

  const setDigit = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[index] = digit;
    setDigits(next);
    setError('');
    if (digit && index < CODE_LENGTH - 1) inputRefs.current[index + 1]?.focus();
    if (digit && next.every((d) => d !== '')) void verify(next.join(''));
  };

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (event.key === 'ArrowLeft' && index > 0) inputRefs.current[index - 1]?.focus();
    if (event.key === 'ArrowRight' && index < CODE_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '');
    if (!pasted) return;
    event.preventDefault();
    const next = Array(CODE_LENGTH)
      .fill('')
      .map((_, i) => pasted[i] ?? '');
    setDigits(next);
    setError('');
    const filled = Math.min(pasted.length, CODE_LENGTH);
    inputRefs.current[Math.min(filled, CODE_LENGTH - 1)]?.focus();
    if (filled === CODE_LENGTH) void verify(next.join(''));
  };

  /* ------------------------------ Pieces ----------------------------- */

  const score = passwordScore(password);

  const passwordField = (label: string, autoComplete: string, autoFocus = false) => (
    <label className="field">
      <span>{label}</span>
      <span className="password-wrap">
        <input
          type={showPassword ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          required
        />
        <button
          type="button"
          className="password-toggle"
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          aria-pressed={showPassword}
          onClick={() => setShowPassword((s) => !s)}
        >
          {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </span>
    </label>
  );

  const confirmField = (
    <label className="field">
      <span>Confirm password</span>
      <span className="password-wrap">
        <input
          type={showPassword ? 'text' : 'password'}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Type it again"
          autoComplete="new-password"
          required
        />
        <button
          type="button"
          className="password-toggle"
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          aria-pressed={showPassword}
          onClick={() => setShowPassword((s) => !s)}
        >
          {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </span>
    </label>
  );

  const strengthHint = (
    <div className="password-strength" aria-live="polite">
      <span className="password-strength__bar" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={score >= i ? `is-on is-on--${score}` : ''} />
        ))}
      </span>
      <small>
        {password
          ? `${STRENGTH_LABELS[score]}${password.length < MIN_PASSWORD_LENGTH ? ` — at least ${MIN_PASSWORD_LENGTH} characters` : ''}`
          : `At least ${MIN_PASSWORD_LENGTH} characters. Mix letters and numbers.`}
      </small>
    </div>
  );

  const emailField = (autoFocus = false) => (
    <label className="field">
      <span>Email</span>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
        autoComplete="email"
        autoFocus={autoFocus}
        required
      />
    </label>
  );

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const heading =
    view === 'reset'
      ? 'Set a new password'
      : view === 'forgot'
        ? 'Forgot your password?'
        : view === 'code' || view === 'code-email'
          ? 'Sign in with email code'
          : mode === 'create'
            ? 'Create your account'
            : 'Sign in to DevHire';

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="modal modal--narrow"
        role="dialog"
        aria-modal="true"
        aria-label={heading}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal__head">
          <h2>{heading}</h2>
          <button type="button" className="icon-btn" aria-label="Close"
            title="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        {view === 'password' && (
          <form
            className="form"
            onSubmit={mode === 'create' ? handleCreateAccount : handleSignIn}
          >
            <div className="auth-tabs" role="tablist" aria-label="Account">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                className={mode === 'signin' ? 'is-active' : ''}
                onClick={() => switchMode('signin')}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'create'}
                className={mode === 'create' ? 'is-active' : ''}
                onClick={() => switchMode('create')}
              >
                Create account
              </button>
            </div>
            <p className="auth-intro">
              {mode === 'create'
                ? 'Your name, email and a password — that is all. Your tracker stays private, only you can see it.'
                : 'Welcome back. Sign in with your email and password.'}
            </p>
            {mode === 'create' && (
              <label className="field">
                <span>Full name</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  autoComplete="name"
                  autoFocus
                  required
                />
              </label>
            )}
            {emailField(mode === 'signin')}
            {passwordField(
              'Password',
              mode === 'create' ? 'new-password' : 'current-password',
            )}
            {mode === 'create' && (
              <>
                {strengthHint}
                {confirmField}
              </>
            )}
            {mode === 'signin' && (
              <div className="auth-code-links">
                <button
                  type="button"
                  className="auth-link"
                  onClick={() => {
                    setView('forgot');
                    setError('');
                    setNotice('');
                  }}
                >
                  Forgot password?
                </button>
                <button
                  type="button"
                  className="auth-link"
                  onClick={() => {
                    setView('code-email');
                    setError('');
                    setNotice('');
                  }}
                >
                  Sign in with email code instead
                </button>
              </div>
            )}
            {notice && <p className="auth-notice">{notice}</p>}
            {error && <p className="form__error">{error}</p>}
            <footer className="form__actions">
              <button type="button" className="btn btn--ghost" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn--primary" disabled={busy}>
                {busy
                  ? mode === 'create'
                    ? 'Creating…'
                    : 'Signing in…'
                  : mode === 'create'
                    ? 'Create account'
                    : 'Sign in'}
              </button>
            </footer>
          </form>
        )}

        {view === 'forgot' && (
          <form className="form" onSubmit={handleForgot}>
            <p className="auth-intro">
              Enter your account email and we will send you a link to set a
              new password.
            </p>
            {emailField(true)}
            {notice && <p className="auth-notice">{notice}</p>}
            {error && <p className="form__error">{error}</p>}
            <div className="auth-code-links">
              <button
                type="button"
                className="auth-link"
                onClick={() => {
                  setView('password');
                  setError('');
                  setNotice('');
                }}
              >
                <ArrowLeft size={14} /> Back to sign in
              </button>
            </div>
            <footer className="form__actions">
              <button type="button" className="btn btn--ghost" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn--primary" disabled={busy}>
                {busy ? 'Sending…' : 'Send reset link'}
              </button>
            </footer>
          </form>
        )}

        {view === 'reset' && (
          <form className="form" onSubmit={handleResetPassword}>
            <p className="auth-intro">
              Choose a new password for your DevHire account. You will stay
              signed in on this device.
            </p>
            {passwordField('New password', 'new-password', true)}
            {strengthHint}
            {confirmField}
            {notice && <p className="auth-notice">{notice}</p>}
            {error && <p className="form__error">{error}</p>}
            {resetLinkDead && (
              <div className="auth-code-links">
                <button
                  type="button"
                  className="auth-link"
                  onClick={() => {
                    setResetLinkDead(false);
                    setError('');
                    setNotice('');
                    setPassword('');
                    setConfirmPassword('');
                    setView('forgot');
                  }}
                >
                  Request a new reset link
                </button>
              </div>
            )}
            <footer className="form__actions">
              <button type="button" className="btn btn--ghost" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn--primary" disabled={busy}>
                <KeyRound size={15} /> {busy ? 'Saving…' : 'Save new password'}
              </button>
            </footer>
          </form>
        )}

        {view === 'code-email' && (
          <form className="form" onSubmit={handleCodeEmailSubmit}>
            <p className="auth-intro">
              No password handy? We will email you a 6-digit code instead.
            </p>
            {emailField(true)}
            {notice && <p className="auth-notice">{notice}</p>}
            {error && <p className="form__error">{error}</p>}
            <div className="auth-code-links">
              <button
                type="button"
                className="auth-link"
                onClick={() => {
                  setView('password');
                  setError('');
                  setNotice('');
                }}
              >
                <ArrowLeft size={14} /> Back to password sign in
              </button>
            </div>
            <footer className="form__actions">
              <button type="button" className="btn btn--ghost" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn--primary" disabled={busy}>
                {busy ? 'Sending…' : 'Email me a code'}
              </button>
            </footer>
          </form>
        )}

        {view === 'code' && (
          <form className="form" onSubmit={handleCodeSubmit}>
            <div className="auth-code-head">
              <MailCheck size={34} />
              <p className="auth-intro">
                Code sent to your email — check your inbox or spam folder.
                Enter the 6 digits below to sign in.
              </p>
            </div>

            <div className="otp-boxes" role="group" aria-label="6-digit sign-in code">
              {digits.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => {
                    inputRefs.current[index] = el;
                  }}
                  className="otp-box"
                  type="text"
                  inputMode="numeric"
                  autoComplete={index === 0 ? 'one-time-code' : 'off'}
                  aria-label={`Digit ${index + 1} of ${CODE_LENGTH}`}
                  maxLength={1}
                  value={digit}
                  disabled={busy}
                  onChange={(e) => setDigit(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  onPaste={handlePaste}
                  onFocus={(e) => e.target.select()}
                />
              ))}
            </div>

            {notice && <p className="auth-notice">{notice}</p>}
            {error && <p className="form__error">{error}</p>}

            <div className="auth-code-links">
              <button
                type="button"
                className="auth-link"
                onClick={() => {
                  setView('code-email');
                  setDigits(Array(CODE_LENGTH).fill(''));
                  setError('');
                  setNotice('');
                }}
              >
                <ArrowLeft size={14} /> Use a different email
              </button>
              <button
                type="button"
                className="auth-link"
                onClick={() => void handleResend()}
                disabled={cooldown > 0 || busy}
              >
                {busy
                  ? 'Sending…'
                  : cooldown > 0
                    ? `Resend code in ${cooldown}s`
                    : 'Resend code'}
              </button>
            </div>

            <footer className="form__actions">
              <button type="button" className="btn btn--ghost" onClick={onClose}>
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn--primary"
                disabled={busy || digits.some((d) => d === '')}
              >
                <KeyRound size={15} /> {busy ? 'Verifying…' : 'Verify & sign in'}
              </button>
            </footer>
          </form>
        )}
      </div>
    </div>
  );
}
