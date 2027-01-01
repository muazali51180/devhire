import type {
  Application,
  ApplicationDraft,
  Status,
  UniversityStatus,
  UniversityTask,
  UniversityTaskDraft,
  UniversityType,
  WorkType,
} from '../types';
import { seedApplications, seedUniversityTasks } from './seed';
import { supabase } from './supabase';

/**
 * One interface, two backends:
 *
 * - DemoStore keeps everything in localStorage, seeded with sample data,
 *   so the app works instantly with no account and no backend.
 * - SupabaseStore talks to Postgres; row-level security guarantees a
 *   signed-in user only ever touches their own rows.
 *
 * The UI never knows which one it is using.
 */
export interface ApplicationStore {
  list(): Promise<Application[]>;
  create(draft: ApplicationDraft): Promise<Application>;
  update(id: string, draft: ApplicationDraft): Promise<Application>;
  setStatus(id: string, status: Status): Promise<void>;
  remove(id: string): Promise<void>;
}

/* ------------------------------- Demo store ------------------------------ */

const DEMO_KEY = 'devhire.demo.applications.v1';

export class DemoStore implements ApplicationStore {
  private read(): Application[] {
    try {
      const raw = localStorage.getItem(DEMO_KEY);
      if (raw) return JSON.parse(raw) as Application[];
    } catch {
      // Corrupt storage should never break the demo — fall through to seed.
    }
    const seeded = seedApplications();
    this.write(seeded);
    return seeded;
  }

  private write(applications: Application[]): void {
    try {
      localStorage.setItem(DEMO_KEY, JSON.stringify(applications));
    } catch {
      // Storage full/blocked: the in-memory state still works for the session.
    }
  }

  async list(): Promise<Application[]> {
    return this.read();
  }

  async create(draft: ApplicationDraft): Promise<Application> {
    const now = new Date().toISOString();
    const application: Application = {
      ...draft,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    };
    this.write([application, ...this.read()]);
    return application;
  }

  async update(id: string, draft: ApplicationDraft): Promise<Application> {
    const applications = this.read();
    const index = applications.findIndex((a) => a.id === id);
    if (index === -1) throw new Error('Application not found');
    const updated: Application = {
      ...applications[index],
      ...draft,
      updatedAt: new Date().toISOString(),
    };
    applications[index] = updated;
    this.write(applications);
    return updated;
  }

  async setStatus(id: string, status: Status): Promise<void> {
    const applications = this.read();
    const target = applications.find((a) => a.id === id);
    if (!target) return;
    target.status = status;
    target.updatedAt = new Date().toISOString();
    this.write(applications);
  }

  async remove(id: string): Promise<void> {
    this.write(this.read().filter((a) => a.id !== id));
  }
}

/* ----------------------------- Supabase store ---------------------------- */

/** Row shape in Postgres (snake_case, nullable dates). */
interface ApplicationRow {
  id: string;
  company: string;
  role: string;
  location: string;
  work_type: WorkType;
  salary: string;
  link: string;
  deadline: string | null;
  applied_date: string | null;
  status: Status;
  notes: string;
  contact: string;
  created_at: string;
  updated_at: string;
}

function fromRow(row: ApplicationRow): Application {
  return {
    id: row.id,
    company: row.company,
    role: row.role,
    location: row.location,
    workType: row.work_type,
    salary: row.salary,
    link: row.link,
    deadline: row.deadline ?? '',
    appliedDate: row.applied_date ?? '',
    status: row.status,
    notes: row.notes,
    contact: row.contact,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toRow(draft: ApplicationDraft) {
  return {
    company: draft.company,
    role: draft.role,
    location: draft.location,
    work_type: draft.workType,
    salary: draft.salary,
    link: draft.link,
    deadline: draft.deadline || null,
    applied_date: draft.appliedDate || null,
    status: draft.status,
    notes: draft.notes,
    contact: draft.contact,
  };
}

export class SupabaseStore implements ApplicationStore {
  constructor(private readonly userId: string) {}

  private get db() {
    if (!supabase) throw new Error('Supabase is not configured');
    return supabase;
  }

  async list(): Promise<Application[]> {
    const { data, error } = await this.db
      .from('applications')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data as ApplicationRow[]).map(fromRow);
  }

  async create(draft: ApplicationDraft): Promise<Application> {
    const { data, error } = await this.db
      .from('applications')
      .insert({ ...toRow(draft), owner_id: this.userId })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return fromRow(data as ApplicationRow);
  }

  async update(id: string, draft: ApplicationDraft): Promise<Application> {
    const { data, error } = await this.db
      .from('applications')
      .update(toRow(draft))
      .eq('id', id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return fromRow(data as ApplicationRow);
  }

  async setStatus(id: string, status: Status): Promise<void> {
    const { error } = await this.db.from('applications').update({ status }).eq('id', id);
    if (error) throw new Error(error.message);
  }

  async remove(id: string): Promise<void> {
    const { error } = await this.db.from('applications').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }
}

/* --------------------------- University tasks ---------------------------- */

/**
 * Same one-interface-two-backends pattern as applications, for university
 * tasks (Moellim assignments, labs, activities, tests).
 */
export interface UniversityTaskStore {
  list(): Promise<UniversityTask[]>;
  create(draft: UniversityTaskDraft): Promise<UniversityTask>;
  update(id: string, draft: UniversityTaskDraft): Promise<UniversityTask>;
  setStatus(id: string, status: UniversityStatus): Promise<void>;
  remove(id: string): Promise<void>;
}

const DEMO_UNIVERSITY_KEY = 'devhire.demo.universityTasks.v1';

export class DemoUniversityStore implements UniversityTaskStore {
  private read(): UniversityTask[] {
    try {
      const raw = localStorage.getItem(DEMO_UNIVERSITY_KEY);
      if (raw) return JSON.parse(raw) as UniversityTask[];
    } catch {
      // Corrupt storage should never break the demo — fall through to seed.
    }
    const seeded = seedUniversityTasks();
    this.write(seeded);
    return seeded;
  }

  private write(tasks: UniversityTask[]): void {
    try {
      localStorage.setItem(DEMO_UNIVERSITY_KEY, JSON.stringify(tasks));
    } catch {
      // Storage full/blocked: the in-memory state still works for the session.
    }
  }

  async list(): Promise<UniversityTask[]> {
    return this.read();
  }

  async create(draft: UniversityTaskDraft): Promise<UniversityTask> {
    const now = new Date().toISOString();
    const task: UniversityTask = {
      ...draft,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    };
    this.write([task, ...this.read()]);
    return task;
  }

  async update(id: string, draft: UniversityTaskDraft): Promise<UniversityTask> {
    const tasks = this.read();
    const index = tasks.findIndex((t) => t.id === id);
    if (index === -1) throw new Error('University task not found');
    const updated: UniversityTask = {
      ...tasks[index],
      ...draft,
      updatedAt: new Date().toISOString(),
    };
    tasks[index] = updated;
    this.write(tasks);
    return updated;
  }

  async setStatus(id: string, status: UniversityStatus): Promise<void> {
    const tasks = this.read();
    const target = tasks.find((t) => t.id === id);
    if (!target) return;
    target.status = status;
    target.updatedAt = new Date().toISOString();
    this.write(tasks);
  }

  async remove(id: string): Promise<void> {
    this.write(this.read().filter((t) => t.id !== id));
  }
}

/** Row shape in Postgres (snake_case, nullable deadline). */
interface UniversityTaskRow {
  id: string;
  title: string;
  subject: string;
  type: UniversityType;
  deadline: string | null;
  status: UniversityStatus;
  notes: string;
  link: string;
  created_at: string;
  updated_at: string;
}

function universityFromRow(row: UniversityTaskRow): UniversityTask {
  return {
    id: row.id,
    title: row.title,
    subject: row.subject,
    type: row.type,
    deadline: row.deadline ?? '',
    status: row.status,
    notes: row.notes,
    link: row.link,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function universityToRow(draft: UniversityTaskDraft) {
  return {
    title: draft.title,
    subject: draft.subject,
    type: draft.type,
    deadline: draft.deadline || null,
    status: draft.status,
    notes: draft.notes,
    link: draft.link,
  };
}

export class SupabaseUniversityStore implements UniversityTaskStore {
  constructor(private readonly userId: string) {}

  private get db() {
    if (!supabase) throw new Error('Supabase is not configured');
    return supabase;
  }

  async list(): Promise<UniversityTask[]> {
    const { data, error } = await this.db
      .from('university_tasks')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data as UniversityTaskRow[]).map(universityFromRow);
  }

  async create(draft: UniversityTaskDraft): Promise<UniversityTask> {
    const { data, error } = await this.db
      .from('university_tasks')
      .insert({ ...universityToRow(draft), owner_id: this.userId })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return universityFromRow(data as UniversityTaskRow);
  }

  async update(id: string, draft: UniversityTaskDraft): Promise<UniversityTask> {
    const { data, error } = await this.db
      .from('university_tasks')
      .update(universityToRow(draft))
      .eq('id', id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return universityFromRow(data as UniversityTaskRow);
  }

  async setStatus(id: string, status: UniversityStatus): Promise<void> {
    const { error } = await this.db
      .from('university_tasks')
      .update({ status })
      .eq('id', id);
    if (error) throw new Error(error.message);
  }

  async remove(id: string): Promise<void> {
    const { error } = await this.db.from('university_tasks').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }
}
