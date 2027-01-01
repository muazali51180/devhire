/** The five stages every application moves through, in board order. */
export const STATUSES = ['wishlist', 'applied', 'interview', 'offer', 'rejected'] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABELS: Record<Status, string> = {
  wishlist: 'Wishlist',
  applied: 'Applied',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Rejected',
};

export const WORK_TYPES = ['remote', 'hybrid', 'onsite'] as const;
export type WorkType = (typeof WORK_TYPES)[number];

export const WORK_TYPE_LABELS: Record<WorkType, string> = {
  remote: 'Remote',
  hybrid: 'Hybrid',
  onsite: 'On-site',
};

/** One job application, as the UI works with it (camelCase). */
export interface Application {
  id: string;
  company: string;
  role: string;
  location: string;
  workType: WorkType;
  /** Free text on purpose: "PKR 40,000/month", "$500/month", "Unpaid" … */
  salary: string;
  link: string;
  /** ISO date (yyyy-mm-dd) or '' when there is no deadline. */
  deadline: string;
  /** ISO date (yyyy-mm-dd) or '' when not applied yet. */
  appliedDate: string;
  status: Status;
  notes: string;
  contact: string;
  createdAt: string;
  updatedAt: string;
}

/** What the add/edit form produces — everything except bookkeeping fields. */
export type ApplicationDraft = Omit<Application, 'id' | 'createdAt' | 'updatedAt'>;

export type SortKey = 'deadline' | 'appliedDate' | 'createdAt' | 'company';

export const SORT_LABELS: Record<SortKey, string> = {
  deadline: 'Deadline (soonest)',
  appliedDate: 'Applied date (newest)',
  createdAt: 'Recently added',
  company: 'Company (A–Z)',
};

/* ------------------------------ University ------------------------------ */

/** The three states a university task moves through, in board order. */
export const UNIVERSITY_STATUSES = ['pending', 'done', 'submitted'] as const;
export type UniversityStatus = (typeof UNIVERSITY_STATUSES)[number];

export const UNIVERSITY_STATUS_LABELS: Record<UniversityStatus, string> = {
  pending: 'Pending',
  done: 'Done',
  submitted: 'Submitted',
};

export const UNIVERSITY_TYPES = ['assignment', 'lab', 'activity', 'test', 'other'] as const;
export type UniversityType = (typeof UNIVERSITY_TYPES)[number];

export const UNIVERSITY_TYPE_LABELS: Record<UniversityType, string> = {
  assignment: 'Assignment',
  lab: 'Lab',
  activity: 'Activity',
  test: 'Test',
  other: 'Other',
};

/** One university task (Moellim assignment, lab, activity, test …). */
export interface UniversityTask {
  id: string;
  title: string;
  /** Course / subject name, e.g. "DevOps and SRE". */
  subject: string;
  type: UniversityType;
  /** ISO date (yyyy-mm-dd) or '' when there is no deadline. */
  deadline: string;
  status: UniversityStatus;
  notes: string;
  /** Optional link, e.g. the Moellim activity URL. */
  link: string;
  createdAt: string;
  updatedAt: string;
}

/** What the add/edit form produces — everything except bookkeeping fields. */
export type UniversityTaskDraft = Omit<UniversityTask, 'id' | 'createdAt' | 'updatedAt'>;

export type UniversitySortKey = 'deadline' | 'createdAt' | 'subject';

export const UNIVERSITY_SORT_LABELS: Record<UniversitySortKey, string> = {
  deadline: 'Deadline (soonest)',
  createdAt: 'Recently added',
  subject: 'Subject (A–Z)',
};
