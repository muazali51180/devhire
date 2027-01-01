import {
  AlarmClock,
  ArrowRight,
  BarChart3,
  BriefcaseBusiness,
  KanbanSquare,
  LogIn,
  ShieldCheck,
} from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';

interface Props {
  onTryDemo: () => void;
  onSignIn: () => void;
}

const FEATURES = [
  {
    icon: KanbanSquare,
    title: 'Pipeline board',
    text: 'Every application in one board — Wishlist, Applied, Interview, Offer, Rejected. Drag a card when things move.',
  },
  {
    icon: AlarmClock,
    title: 'Deadline reminders',
    text: 'Due-soon and overdue deadlines are highlighted automatically, so a closing listing never slips past you.',
  },
  {
    icon: BarChart3,
    title: 'Response-rate stats',
    text: 'See how many applications turned into interviews and offers, and whether your CV is actually working.',
  },
  {
    icon: ShieldCheck,
    title: 'Private by design',
    text: 'Sign in with a 6-digit email OTP code — no password. Postgres row-level security means your tracker is visible to you alone.',
  },
];

export default function Landing({ onTryDemo, onSignIn }: Props) {
  return (
    <main className="landing">
      <section className="hero">
        <p className="hero__eyebrow">
          <BriefcaseBusiness size={15} /> For developers on the hunt
        </p>
        <h1 className="hero__title">
          Every application.
          <br />
          <span className="hero__accent">One board. Zero chaos.</span>
        </h1>
        <p className="hero__sub">
          DevHire tracks your job hunt from wishlist to offer — deadlines,
          contacts, notes and response-rate stats in one place, instead of
          scattered across email threads, screenshots and sticky notes.
        </p>
        <div className="hero__actions">
          <button type="button" className="btn btn--primary btn--lg" onClick={onTryDemo}>
            Try the demo <ArrowRight size={18} />
          </button>
          {isSupabaseConfigured && (
            <button type="button" className="btn btn--ghost btn--lg" onClick={onSignIn}>
              <LogIn size={18} /> Sign in
            </button>
          )}
        </div>
        <p className="hero__note">
          Demo opens instantly with sample data — no sign-up, nothing to install.
        </p>
      </section>

      <section className="features" aria-label="Features">
        {FEATURES.map((feature) => (
          <article key={feature.title} className="feature">
            <feature.icon size={22} className="feature__icon" />
            <h2>{feature.title}</h2>
            <p>{feature.text}</p>
          </article>
        ))}
      </section>

      <footer className="landing__footer">
        Built by{' '}
        <a href="https://muaz-ali-portfolio.vercel.app" target="_blank" rel="noreferrer">
          Muaz Ali
        </a>{' '}
        — full-stack developer, Lahore. React · TypeScript · Supabase.
      </footer>
    </main>
  );
}
