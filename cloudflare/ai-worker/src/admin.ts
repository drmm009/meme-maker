// PUT /admin/upload?path=uploads/<template id>/<media|thumb>.<ext>, the body one picture or clip, from
// the app's admin page (src/components/admin/): stores it in our media bucket (memelime-media, served at
// cdn.memelime.com) through the Worker's R2 binding, so there is no storage key anywhere.
//
// Only an admin may: the request carries the person's own sign-in (Authorization: Bearer <access
// token>), and the Worker asks the database whether that account is one (public.is_admin(), with the
// project's public key and that token; supabase/migrations/20261210150000_admins.sql). The template's
// row is then added by the admin page itself, under the same rule.

export interface AdminEnv {
  MEDIA: { put: (key: string, body: ReadableStream | ArrayBuffer | null, options?: Record<string, unknown>) => Promise<unknown> };
  SUPABASE_URL: string;
  SUPABASE_KEY: string;
}

// What may be stored, by extension: its type and how big it may be.
const KINDS: Record<string, { type: string; maxBytes: number }> = {
  webp: { type: 'image/webp', maxBytes: 15 * 1024 * 1024 },
  jpg: { type: 'image/jpeg', maxBytes: 15 * 1024 * 1024 },
  png: { type: 'image/png', maxBytes: 15 * 1024 * 1024 },
  mp4: { type: 'video/mp4', maxBytes: 95 * 1024 * 1024 },
  webm: { type: 'video/webm', maxBytes: 95 * 1024 * 1024 },
  mov: { type: 'video/quicktime', maxBytes: 95 * 1024 * 1024 },
};

// uploads/<id>/media.<ext> or uploads/<id>/thumb.<ext>; the id as the catalog's (templates.id).
const PATH = /^uploads\/([a-z0-9][a-z0-9-]{1,63})\/(media|thumb)\.([a-z0-9]{3,4})$/;

export function uploadTarget(path: string | null): { path: string; type: string; maxBytes: number } | null {
  const m = path ? PATH.exec(path) : null;
  const kind = m && KINDS[m[3]];
  if (!m || !kind) return null;
  // A thumbnail is a picture, and a small one.
  if (m[2] === 'thumb' && !kind.type.startsWith('image/')) return null;
  return { path: m[0], type: kind.type, maxBytes: m[2] === 'thumb' ? 2 * 1024 * 1024 : kind.maxBytes };
}

// Whether the access token is an admin's: the database answers for the account it signs in.
export async function isAdmin(env: AdminEnv, token: string): Promise<boolean> {
  if (!token || !env.SUPABASE_URL || !env.SUPABASE_KEY) return false;
  try {
    const res = await fetch(`${env.SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/rpc/is_admin`, {
      method: 'POST',
      headers: { apikey: env.SUPABASE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    return res.ok && (await res.json()) === true;
  } catch (err) {
    console.error('admin-upload', 'is_admin', (err as Error)?.message || err);
    return false;
  }
}

export async function handleUpload(req: Request, env: AdminEnv, reply: (status: number, body: Record<string, unknown>) => Response): Promise<Response> {
  if (req.method !== 'PUT') return reply(405, { error: 'Use PUT.' });
  const target = uploadTarget(new URL(req.url).searchParams.get('path'));
  if (!target) return reply(400, { error: 'Not a file the catalog takes.' });
  const type = (req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (type !== target.type) return reply(415, { error: `Send it as ${target.type}.` });
  const length = Number(req.headers.get('content-length'));
  if (!length) return reply(411, { error: 'Say how big the file is.' });
  if (length > target.maxBytes) return reply(413, { error: `Too big: at most ${Math.round(target.maxBytes / 1024 / 1024)} MB.` });

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!(await isAdmin(env, token))) return reply(403, { error: 'Only an admin can add templates.' });

  await env.MEDIA.put(target.path, req.body, { httpMetadata: { contentType: target.type, cacheControl: 'public, max-age=86400' } });
  console.log('admin-upload', target.path, length);
  return reply(200, { path: target.path });
}
