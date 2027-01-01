import type { CSSProperties } from 'react';
import {
  AlarmClock,
  ArrowRight,
  BarChart3,
  BellRing,
  BriefcaseBusiness,
  KanbanSquare,
  LogIn,
  ShieldCheck,
  Trophy,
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
    text: 'Due-soon and overdue deadlines are highlighted automatically, and we email you the day before — so a closing listing never slips past you.',
  },
  {
    icon: BarChart3,
    title: 'Response-rate stats',
    text: 'See how many applications turned into interviews and offers, and whether your CV is actually working.',
  },
  {
    icon: BriefcaseBusiness,
    title: 'University section',
    text: 'Assignments, labs and tests on their own Pending, Done, Submitted board — with the same deadline reminders.',
  },
  {
    icon: ShieldCheck,
    title: 'Private by design',
    text: 'Create an account with your name, email and password. Postgres row-level security means your tracker is visible to you alone.',
  },
];

/** Static mini-board shown in the hero so visitors see the product instantly. */
const PREVIEW: Array<{
  status: string;
  label: string;
  cards: Array<{ company: string; role: string; tag?: string; offer?: boolean }>;
}> = [
  {
    status: 'wishlist',
    label: 'Wishlist',
    cards: [
      { company: 'PixelForge', role: 'Frontend Intern' },
      { company: 'CloudNine', role: 'React Developer' },
    ],
  },
  {
    status: 'applied',
    label: 'Applied',
    cards: [
      { company: 'Najoomi', role: 'Software Intern', tag: 'Deadline tomorrow' },
      { company: 'Buggcy', role: 'Full Stack Intern' },
    ],
  },
  {
    status: 'interview',
    label: 'Interview',
    cards: [{ company: 'DataNest', role: 'Junior Developer', tag: 'Round 2 · Fri' }],
  },
  {
    status: 'offer',
    label: 'Offer',
    cards: [{ company: 'WebWorks', role: 'React Intern', tag: 'Offer received', offer: true }],
  },
  {
    status: 'rejected',
    label: 'Rejected',
    cards: [{ company: 'OldCorp', role: 'Web Developer' }],
  },
];

const delay = (ms: number): CSSProperties => ({ '--d': `${ms}ms` }) as CSSProperties;

export default function Landing({ onTryDemo, onSignIn }: Props) {
  return (
    <main className="landing">
      <section className="hero">
        <p className="hero__eyebrow reveal" style={delay(0)}>
          ⚡ Your Productivity Hub
        </p>
        <h1 className="hero__title reveal" style={delay(70)}>
          Track. Organize. <span className="hero__accent">Achieve.</span>
        </h1>
        <p className="hero__sub reveal" style={delay(140)}>
          Whether you're a student, teacher, or professional — DevHire helps
          you stay on top of job applications, assignments, and deadlines,
          all in one place.
        </p>
        <div className="hero__actions reveal" style={delay(210)}>
          <button
            type="button"
            className="btn btn--primary btn--lg"
            onClick={isSupabaseConfigured ? onSignIn : onTryDemo}
          >
            Get Started Free <ArrowRight size={18} />
          </button>
          <button type="button" className="btn btn--ghost btn--lg" onClick={onTryDemo}>
            <LogIn size={18} /> Try the demo
          </button>
        </div>
        <p className="hero__note reveal" style={delay(280)}>
          <strong>Demo opens instantly</strong> with sample data — no sign-up,
          nothing to install.
        </p>

        <div className="preview reveal" style={delay(360)} aria-hidden="true">
          <div className="preview__glow" />
          <span className="preview__badge preview__badge--interview">
            <BellRing size={15} /> Interview on Friday
          </span>
          <span className="preview__badge preview__badge--rate">
            <Trophy size={15} /> Deadline reminders by email
          </span>
          <div className="preview__window">
            <div className="preview__bar">
              <i />
              <i />
              <i />
              <span>devhire — sample board</span>
            </div>
            <div className="preview__board">
              {PREVIEW.map((col) => (
                <div key={col.status} className={`preview__col preview__col--${col.status}`}>
                  <h3>{col.label}</h3>
                  {col.cards.map((card) => (
                    <div key={card.company} className="preview__card">
                      <b>{card.company}</b>
                      <small>{card.role}</small>
                      {card.tag && <em className={card.offer ? 'is-offer' : ''}>{card.tag}</em>}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="features" aria-label="Features">
        {FEATURES.map((feature, i) => (
          <article key={feature.title} className="feature reveal" style={delay(120 + i * 80)}>
            <span className="feature__chip">
              <feature.icon size={22} />
            </span>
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
