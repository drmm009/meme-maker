// The few calls the app makes to Supabase, as plain fetches to its REST API (PostgREST), so no client
// library is bundled. Every call gives up after a few seconds; callers treat a failure as "the backend
// isn't there right now" and carry on with what's on the device.
import { SUPABASE_KEY, SUPABASE_URL, backendConfigured } from './config';

const headers = (): Record<string, string> => ({
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
});

async function call(path: string, init: RequestInit, ms: number): Promise<Response> {
  if (!backendConfigured()) throw new Error('backend not configured');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, signal: ctl.signal });
    if (!res.ok) throw new Error(`Supabase ${res.status} for ${path.split('?')[0]}`);
    return res;
  } finally {
    clearTimeout(timer);
  }
}

// Rows from a table or view, e.g. restGet('templates?select=id,name&status=eq.published').
export async function restGet<T>(path: string, ms = 8000): Promise<T> {
  const res = await call(path, { headers: headers() }, ms);
  return (await res.json()) as T;
}

// A database function, e.g. rpc('record_template_event', { template_id, event }).
export async function rpc(name: string, args: Record<string, unknown>, ms = 6000): Promise<void> {
  await call(`rpc/${name}`, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(args),
    keepalive: true,
  }, ms);
}
