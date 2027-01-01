import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { ArrowLeft, KeyRound, MailCheck, X } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface Props {
  onClose: () => void;
}

const CODE_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 60;

/** Turn Supabase auth errors into messages a user can act on. */
function friendlyError(message: string, context: 'send' | 'verify'): string {
  const lower = message.toLowerCase();
  if (lower.includes('rate limit')) {
    return 'Too many codes requested. Please wait a minute and try again.';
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

/**
 * Passwordless sign-in with a 6-digit email OTP code: step 1 emails the
 * code, step 2 verifies it. No magic link, so sign-in works even when the
 * email is opened on a different device than the browser.
 */
export default function AuthModal({ onClose }: Props) {
  const [mode, setMode] = useState<'signin' | 'create'>('signin');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''));
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  // Resend cooldown ticker.
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  // Focus the first code box when step 2 opens.
  useEffect(() => {
    if (step === 'code') inputRefs.current[0]?.focus();
  }, [step]);

  const sendCode = async (): Promise<boolean> => {
    if (!supabase) return false;
    setSending(true);
    setError('');
    setNotice('');
    const { error: authError } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        shouldCreateUser: true,
        ...(mode === 'create' && name.trim()
          ? { data: { full_name: name.trim() } }
          : {}),
      },
    });
    setSending(false);
    if (authError) {
      setError(friendlyError(authError.message, 'send'));
      return false;
    }
    setCooldown(RESEND_COOLDOWN_SECONDS);
    return true;
  };

  const handleEmailSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (await sendCode()) {
      setDigits(Array(CODE_LENGTH).fill(''));
      setStep('code');
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || sending) return;
    if (await sendCode()) {
      setDigits(Array(CODE_LENGTH).fill(''));
      setNotice(`A new code was sent to ${email.trim()}.`);
      inputRefs.current[0]?.focus();
    }
  };

  const verify = async (code: string) => {
    if (!supabase || verifying) return;
    setVerifying(true);
    setError('');
    const { error: authError } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code,
      type: 'email',
    });
    setVerifying(false);
    if (authError) {
      setError(friendlyError(authError.message, 'verify'));
      setDigits(Array(CODE_LENGTH).fill(''));
      inputRefs.current[0]?.focus();
    } else {
      // Session is set; App's onAuthStateChange switches to account mode.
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
    if (digit && index < CODE_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
    if (digit && next.every((d) => d !== '')) {
      void verify(next.join(''));
    }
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

  const backToEmail = () => {
    setStep('email');
    setDigits(Array(CODE_LENGTH).fill(''));
    setError('');
    setNotice('');
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="modal modal--narrow"
        role="dialog"
        aria-modal="true"
        aria-label="Sign in or create account"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal__head">
          <h2>{mode === 'create' ? 'Create your account' : 'Sign in to DevHire'}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        {step === 'email' ? (
          <form className="form" onSubmit={handleEmailSubmit}>
            <div className="auth-tabs" role="tablist" aria-label="Account">
              <button type="button" role="tab" aria-selected={mode === 'signin'} className={mode === 'signin' ? 'is-active' : ''} onClick={() => setMode('signin')}>
                Sign in
              </button>
              <button type="button" role="tab" aria-selected={mode === 'create'} className={mode === 'create' ? 'is-active' : ''} onClick={() => setMode('create')}>
                Create account
              </button>
            </div>
            <p className="auth-intro">
              No password needed. We will email you a 6-digit code. Your
              tracker is private — only you can see your applications and tasks.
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
            <label className="field">
              <span>Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                autoFocus={mode === 'signin'}
                required
              />
            </label>
            {error && <p className="form__error">{error}</p>}
            <footer className="form__actions">
              <button type="button" className="btn btn--ghost" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn--primary" disabled={sending}>
                {sending ? 'Sending…' : mode === 'create' ? 'Create account — email me a code' : 'Email me a code'}
              </button>
            </footer>
          </form>
        ) : (
          <form className="form" onSubmit={handleCodeSubmit}>
            <div className="auth-code-head">
              <MailCheck size={34} />
              <p className="auth-intro">
                We sent a 6-digit code to <strong>{email.trim()}</strong>.
                Enter it below to sign in. The code expires soon — check your
                spam folder if it does not arrive.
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
                  disabled={verifying}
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
              <button type="button" className="auth-link" onClick={backToEmail}>
                <ArrowLeft size={14} /> Use a different email
              </button>
              <button
                type="button"
                className="auth-link"
                onClick={() => void handleResend()}
                disabled={cooldown > 0 || sending}
              >
                {sending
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
                disabled={verifying || digits.some((d) => d === '')}
              >
                <KeyRound size={15} /> {verifying ? 'Verifying…' : 'Verify & sign in'}
              </button>
            </footer>
          </form>
        )}
      </div>
    </div>
  );
}
