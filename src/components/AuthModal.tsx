import { useState, type FormEvent } from 'react';
import { MailCheck, X } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface Props {
  onClose: () => void;
}

/**
 * Passwordless sign-in: Supabase emails a magic link, clicking it lands
 * back on this page with a session. No passwords to store or leak.
 */
export default function AuthModal({ onClose }: Props) {
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase) return;
    setSending(true);
    setError('');
    const { error: authError } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.href },
    });
    setSending(false);
    if (authError) {
      setError(authError.message);
    } else {
      setSent(true);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="modal modal--narrow"
        role="dialog"
        aria-modal="true"
        aria-label="Sign in"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal__head">
          <h2>Sign in to DevHire</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        {sent ? (
          <div className="auth-sent">
            <MailCheck size={40} />
            <p>
              Magic link sent to <strong>{email}</strong>. Open it on this device and
              you will be signed in — your applications sync to your account.
            </p>
            <button type="button" className="btn btn--primary" onClick={onClose}>
              Done
            </button>
          </div>
        ) : (
          <form className="form" onSubmit={handleSubmit}>
            <p className="auth-intro">
              No password needed. Enter your email and we will send you a sign-in
              link. Your tracker is private — row-level security means only you
              can see your applications.
            </p>
            <label className="field">
              <span>Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoFocus
                required
              />
            </label>
            {error && <p className="form__error">{error}</p>}
            <footer className="form__actions">
              <button type="button" className="btn btn--ghost" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn--primary" disabled={sending}>
                {sending ? 'Sending…' : 'Email me a sign-in link'}
              </button>
            </footer>
          </form>
        )}
      </div>
    </div>
  );
}
