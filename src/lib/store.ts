import type { Application, ApplicationDraft, Status, WorkType } from '../types';
import { seedApplications } from './seed';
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
