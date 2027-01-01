import type { Application } from '../types';
import { deadlineState } from './dates';

export interface DashboardStats {
  total: number;
  /** Applications that reached (or passed) the interview stage. */
  interviews: number;
  offers: number;
  /**
   * Share of submitted applications that got any response
   * (interview, offer or rejection), 0–100. Wishlist items are not
   * submitted yet, so they don't count against the rate.
   */
  responseRate: number;
  /** Deadlines that need attention: overdue + due within 3 days. */
  urgentDeadlines: number;
}

export function computeStats(applications: Application[]): DashboardStats {
  const total = applications.length;
  const interviews = applications.filter(
    (a) => a.status === 'interview' || a.status === 'offer',
  ).length;
  const offers = applications.filter((a) => a.status === 'offer').length;

  const submitted = applications.filter((a) => a.status !== 'wishlist');
  const responded = submitted.filter((a) => a.status !== 'applied');
  const responseRate =
    submitted.length === 0 ? 0 : Math.round((responded.length / submitted.length) * 100);

  const urgentDeadlines = applications.filter((a) => {
    const state = deadlineState(a.deadline, a.status);
    return state === 'overdue' || state === 'due-soon';
  }).length;

  return { total, interviews, offers, responseRate, urgentDeadlines };
}
