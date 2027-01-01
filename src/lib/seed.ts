import type { Application, UniversityTask } from '../types';
import { offsetISO } from './dates';

/**
 * Demo data: a realistic remote-internship hunt from Lahore.
 *
 * Dates are generated relative to today, so the deadline highlights
 * (due soon / overdue) always demonstrate themselves whenever the demo
 * is opened. Companies are fictional examples.
 */
export function seedApplications(): Application[] {
  const now = new Date().toISOString();
  const make = (
    partial: Partial<Application> & Pick<Application, 'company' | 'role' | 'status'>,
    index: number,
  ): Application => ({
    id: `demo-${index + 1}`,
    location: 'Remote (Pakistan)',
    workType: 'remote',
    salary: '',
    link: '',
    deadline: '',
    appliedDate: '',
    notes: '',
    contact: '',
    createdAt: now,
    updatedAt: now,
    ...partial,
  });

  return [
    make(
      {
        company: 'PixelForge Studio',
        role: 'Frontend Developer Intern',
        salary: 'PKR 45,000/month',
        deadline: offsetISO(2),
        status: 'wishlist',
        notes: 'React + TypeScript. Portfolio link required — send the Vercel one. Night shift, US hours.',
        contact: 'careers@pixelforge.example',
      },
      0,
    ),
    make(
      {
        company: 'CloudBridge Labs',
        role: 'Full Stack Intern (MERN)',
        salary: 'PKR 50,000/month',
        deadline: offsetISO(-1),
        status: 'wishlist',
        notes: 'Deadline just passed — email HR anyway, listings often stay open a few extra days.',
      },
      1,
    ),
    make(
      {
        company: 'CodeNest',
        role: 'React Developer Intern',
        salary: 'PKR 35,000–50,000/month',
        appliedDate: offsetISO(-6),
        deadline: offsetISO(9),
        status: 'applied',
        notes: 'Applied by email with CV + GitHub. Mentioned Match Wallet and LifeLink.',
        contact: 'hr@codenest.example',
      },
      2,
    ),
    make(
      {
        company: 'AppNest Technologies',
        role: 'Software Developer Intern',
        location: 'Remote (Pakistan)',
        salary: 'PKR 40,000/month',
        appliedDate: offsetISO(-11),
        status: 'applied',
        notes: 'Open application sent after the intern role closed. Follow up after two weeks.',
      },
      3,
    ),
    make(
      {
        company: 'DataWala',
        role: 'Junior Web Developer',
        location: 'Lahore (Hybrid)',
        workType: 'hybrid',
        salary: 'PKR 70,000/month',
        appliedDate: offsetISO(-14),
        status: 'interview',
        notes: 'Technical interview done — React hooks, REST APIs, one SQL question. Waiting on HR round.',
        contact: 'Recruiter: Ahmed R.',
      },
      4,
    ),
    make(
      {
        company: 'FinEdge',
        role: 'Frontend Intern',
        salary: '$300/month',
        appliedDate: offsetISO(-20),
        status: 'interview',
        notes: 'Take-home task submitted: dashboard UI in React + TypeScript. Review call next week.',
      },
      5,
    ),
    make(
      {
        company: 'HealthSync',
        role: 'Full Stack Developer Intern',
        salary: 'PKR 60,000/month',
        appliedDate: offsetISO(-28),
        status: 'offer',
        notes: 'Offer received! 3 months, remote, possible full-time conversion. Reply by Friday.',
        contact: 'hr@healthsync.example',
      },
      6,
    ),
    make(
      {
        company: 'RemoteStack',
        role: 'Web Developer Intern',
        salary: 'PKR 30,000/month',
        appliedDate: offsetISO(-24),
        status: 'rejected',
        notes: 'Rejected after screening — wanted 1+ year experience. Reapply after final semester.',
      },
      7,
    ),
    make(
      {
        company: 'GrainTech',
        role: 'AI/ML Intern',
        location: 'Lahore (On-site)',
        workType: 'onsite',
        salary: 'PKR 35,000/month',
        deadline: offsetISO(6),
        status: 'wishlist',
        notes: 'Agri-tech startup. Grainex-Mate concept fits well here — polish the README first.',
      },
      8,
    ),
    make(
      {
        company: 'ShopKart',
        role: 'Flutter Developer Intern',
        salary: 'PKR 40,000/month',
        appliedDate: offsetISO(-3),
        deadline: offsetISO(12),
        status: 'applied',
        notes: 'ScoreMate and Petlino mentioned as Flutter proof. They asked for an APK link.',
      },
      9,
    ),
  ];
}

/**
 * Demo university tasks: generic sample coursework, relative dates so
 * overdue / due-soon highlights always demonstrate themselves. These are
 * examples only — a signed-in account starts empty and holds real tasks.
 */
export function seedUniversityTasks(): UniversityTask[] {
  const now = new Date().toISOString();
  const make = (
    partial: Partial<UniversityTask> & Pick<UniversityTask, 'title' | 'subject' | 'status'>,
    index: number,
  ): UniversityTask => ({
    id: `demo-uni-${index + 1}`,
    type: 'assignment',
    deadline: '',
    notes: '',
    link: '',
    createdAt: now,
    updatedAt: now,
    ...partial,
  });

  return [
    make(
      {
        title: 'Lab Task 07 — CI pipeline report',
        subject: 'DevOps and SRE',
        type: 'lab',
        deadline: offsetISO(2),
        status: 'pending',
        notes: 'Attach screenshots from your own PC run before uploading.',
      },
      0,
    ),
    make(
      {
        title: 'Assignment 02 — parser implementation',
        subject: 'Compiler Construction',
        type: 'assignment',
        deadline: offsetISO(-1),
        status: 'pending',
        notes: 'Late submission allowed — upload today and note the reason.',
      },
      1,
    ),
    make(
      {
        title: 'Mid-semester competency test',
        subject: 'National Skill Competency Test',
        type: 'test',
        deadline: offsetISO(9),
        status: 'pending',
        notes: 'Revise SQL injection and XSS labs the night before.',
      },
      2,
    ),
    make(
      {
        title: 'FYP-I proposal presentation slides',
        subject: 'Final Year Project-I',
        type: 'activity',
        deadline: offsetISO(5),
        status: 'done',
        notes: 'Slides ready — just needs uploading to the portal.',
      },
      3,
    ),
    make(
      {
        title: 'Lab report — network scanning',
        subject: 'Information Security',
        type: 'lab',
        deadline: offsetISO(-6),
        status: 'submitted',
        notes: 'Uploaded with screenshots. Waiting for grading.',
      },
      4,
    ),
    make(
      {
        title: 'Business model canvas activity',
        subject: 'Technology Venture Development',
        type: 'activity',
        deadline: offsetISO(13),
        status: 'pending',
      },
      5,
    ),
  ];
}
