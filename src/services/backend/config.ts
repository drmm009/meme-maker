// Where MemeLime's backend is, from the build's environment (.env.local; see .env.example). Without a
// Supabase URL and publishable key the app runs as it always has, on the device alone. Only the
// publishable key ever goes in the app (it is public by design; the database's row-level security
// decides what it may do); never the secret key.

const env = import.meta.env as Record<string, string | undefined>;

export const SUPABASE_URL = (env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
export const SUPABASE_KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY || '';

// Where the catalog's pictures and clips are served from: a template's media_path is relative to it.
// The site itself ('./', public/ on memelime.com) until the CDN (https://cdn.memelime.com/) takes over.
export const MEDIA_BASE = (() => {
  const base = env.VITE_MEDIA_BASE || './';
  return base.endsWith('/') ? base : `${base}/`;
})();

export const backendConfigured = (): boolean => Boolean(SUPABASE_URL && SUPABASE_KEY);

// A catalog path as a URL the app can load.
export const mediaUrl = (path: string | null | undefined): string | undefined =>
  path ? (/^(https?:|data:|blob:|\.?\/)/.test(path) ? path : `${MEDIA_BASE}${path}`) : undefined;
