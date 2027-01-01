import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase is optional in DevHire.
 *
 * Configuration comes from public/config.js (window.DEVHIRE_SUPABASE) so the
 * deployed build can be pointed at a project without rebuilding, with
 * VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY as a build-time alternative.
 * When neither is set — placeholders still in place — `supabase` is null
 * and the app runs entirely in demo mode (seeded data + localStorage).
 */
interface RuntimeConfig {
  url?: string;
  anonKey?: string;
}

declare global {
  interface Window {
    DEVHIRE_SUPABASE?: RuntimeConfig;
  }
}

function readConfig(): { url: string; anonKey: string } | null {
  const runtime = typeof window !== 'undefined' ? window.DEVHIRE_SUPABASE : undefined;
  const url = runtime?.url ?? import.meta.env.VITE_SUPABASE_URL;
  const anonKey = runtime?.anonKey ?? import.meta.env.VITE_SUPABASE_ANON_KEY;

  if (!url || !anonKey) return null;
  if (url.includes('YOUR_SUPABASE') || anonKey.includes('YOUR_SUPABASE')) return null;
  if (!url.startsWith('https://')) return null;
  return { url, anonKey };
}

const config = readConfig();

export const supabase: SupabaseClient | null = config
  ? createClient(config.url, config.anonKey)
  : null;

/** True when a real Supabase project is wired up (sign-in available). */
export const isSupabaseConfigured = supabase !== null;
