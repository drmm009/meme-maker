// The admin page's calls (AdminPage.tsx), all made as the signed-in person with their own access
// token: whether they're an admin (public.is_admin()), the catalog's templates whatever their status,
// adding and changing one (the database lets only admins: supabase/migrations/20261210150000_admins.sql),
// uploading its files to our storage through the Worker (cloudflare/ai-worker, PUT /admin/upload), and
// deleting one with its files, also through the Worker (DELETE /admin/template).
import { accountSession } from '../../services/backend/auth';
import { AI_URL } from '../../services/backend/aiCaptions';
import { SUPABASE_KEY, SUPABASE_URL, backendConfigured } from '../../services/backend/config';
import { MIME } from './adminPlan';

export interface AdminTemplate {
  id: string;
  kind: 'image' | 'video' | 'social';
  name: string;
  category_id: string | null;
  status: 'draft' | 'published' | 'retired' | 'taken-down';
  thumb_path: string;
  editorial_score: number;
  created_at: string;
}

export type AdminAccess = 'admin' | 'not-admin' | 'signed-out' | 'no-backend';

const asPerson = (token: string, extra: Record<string, string> = {}): Record<string, string> => ({
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${token}`,
  ...extra,
});

async function token(): Promise<string> {
  const session = await accountSession();
  if (!session) throw new Error('Sign in again first.');
  return session.token;
}

async function db(path: string, init: RequestInit & { token: string }): Promise<Response> {
  const { token: t, headers, ...rest } = init;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...rest, headers: asPerson(t, headers as Record<string, string>) });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.message || `The database said ${res.status}.`);
  }
  return res;
}

// Whether the signed-in person may use the admin page.
export async function adminAccess(): Promise<AdminAccess> {
  if (!backendConfigured() || !AI_URL) return 'no-backend';
  const session = await accountSession().catch(() => null);
  if (!session) return 'signed-out';
  try {
    const res = await db('rpc/is_admin', { method: 'POST', token: session.token, headers: { 'Content-Type': 'application/json' }, body: '{}' });
    return (await res.json()) === true ? 'admin' : 'not-admin';
  } catch {
    return 'not-admin';
  }
}

// The newest templates (every status), or those whose name has `query`.
export async function listTemplates(query = '', limit = 40): Promise<AdminTemplate[]> {
  const q = new URLSearchParams({ select: 'id,kind,name,category_id,status,thumb_path,editorial_score,created_at', order: 'created_at.desc', limit: String(limit) });
  const words = query.trim().replace(/[*,()]/g, ' ').trim();
  if (words) q.set('name', `ilike.*${words}*`);
  const res = await db(`templates?${q}`, { token: await token() });
  return (await res.json()) as AdminTemplate[];
}

export async function addTemplate(row: Record<string, unknown>): Promise<void> {
  await db('templates', {
    method: 'POST',
    token: await token(),
    headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(row),
  });
}

export async function changeTemplate(id: string, patch: Partial<Pick<AdminTemplate, 'status' | 'name' | 'category_id' | 'editorial_score'>>): Promise<void> {
  await db(`templates?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    token: await token(),
    headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(patch),
  });
}

// Deletes a template for good, with its picture or clip and thumbnail (the Worker keeps a file another
// template still uses).
export async function deleteTemplate(id: string): Promise<void> {
  const t = await token();
  let res: Response;
  try {
    res = await fetch(`${AI_URL}/admin/template?id=${encodeURIComponent(id)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${t}` } });
  } catch {
    throw new Error("Couldn't delete it: check your connection.");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error || `Couldn't delete it (${res.status}).`);
  }
}

// Sends one file to our storage at `path` (uploads/<id>/media.mp4…), telling `onProgress` how far
// it has got (0 to 1). XMLHttpRequest, as fetch can't report an upload's progress.
export async function uploadFile(path: string, file: Blob, onProgress: (done: number) => void = () => {}): Promise<void> {
  const t = await token();
  const type = MIME[path.split('.').pop() || ''];
  if (!type) throw new Error('Not a file the catalog takes.');
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', `${AI_URL}/admin/upload?path=${encodeURIComponent(path)}`);
    xhr.setRequestHeader('Authorization', `Bearer ${t}`);
    xhr.setRequestHeader('Content-Type', type);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let message = `Upload failed (${xhr.status}).`;
      try { message = JSON.parse(xhr.responseText).error || message; } catch { /* not JSON */ }
      reject(new Error(message));
    };
    xhr.onerror = () => reject(new Error('Upload failed: check your connection.'));
    xhr.send(file);
  });
}
