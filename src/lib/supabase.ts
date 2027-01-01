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

/**
 * What kind of auth email link (if any) brought the user here.
 *
 * This MUST be read before `createClient` runs: supabase-js consumes the
 * URL hash during client initialisation (and clears it on success), and
 * for an expired/used link it redirects back with error params but emits
 * NO auth event at all — so an app that only listens for
 * `PASSWORD_RECOVERY` silently lands the user on the home page with no
 * reset screen and no explanation. Capturing the intent first lets the
 * UI react deterministically:
 *  - `recovery`: valid-looking reset link → open "Set a new password".
 *  - `error`: expired/used/invalid link → explain + offer a fresh link.
 *  - `code`: PKCE callback (?code=…) → wait for the auth event; if no
 *    session materialises, the link was expired/used.
 */
export type AuthCallbackIntent =
  | { kind: 'recovery' }
  | { kind: 'error'; code: string; description: string }
  | { kind: 'code' }
  | null;

function detectAuthCallbackIntent(): AuthCallbackIntent {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams();
  // Hash params first, search params take precedence (same as supabase-js).
  if (window.location.hash.startsWith('#')) {
    new URLSearchParams(window.location.hash.slice(1)).forEach((v, k) =>
      params.set(k, v),
    );
  }
  new URLSearchParams(window.location.search).forEach((v, k) =>
    params.set(k, v),
  );

  const errorCode = params.get('error_code');
  const error = params.get('error');
  const errorDescription = params.get('error_description');
  if (errorCode || error || errorDescription) {
    return {
      kind: 'error',
      code: errorCode ?? error ?? 'unknown',
      description: errorDescription ?? '',
    };
  }
  if (params.get('type') === 'recovery') return { kind: 'recovery' };
  if (params.get('code')) return { kind: 'code' };
  return null;
}

/** Captured before the Supabase client can consume/clear the URL. */
export const authCallbackIntent: AuthCallbackIntent =
  detectAuthCallbackIntent();

export const supabase: SupabaseClient | null = config
  ? createClient(config.url, config.anonKey)
  : null;

/** Remove auth callback params from the URL without reloading. */
export function clearAuthCallbackFromUrl(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  const hashParams = new URLSearchParams(
    url.hash.startsWith('#') ? url.hash.slice(1) : '',
  );
  const authKeys = [
    'access_token',
    'refresh_token',
    'expires_in',
    'expires_at',
    'token_type',
    'type',
    'error',
    'error_code',
    'error_description',
  ];
  let changed = false;
  for (const key of authKeys) {
    if (hashParams.has(key)) {
      hashParams.delete(key);
      changed = true;
    }
  }
  if (url.searchParams.has('code')) {
    url.searchParams.delete('code');
    changed = true;
  }
  if (!changed && !url.hash) return;
  const rest = hashParams.toString();
  url.hash = rest ? `#${rest}` : '';
  window.history.replaceState(window.history.state, '', url.toString());
}

/** True when a real Supabase project is wired up (sign-in available). */
export const isSupabaseConfigured = supabase !== null;
