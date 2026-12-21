// Cloud backup's rules, shared by the studio-sync and delete-account Edge Functions and tested in
// `npm test` (supabase/tests/studioRules.test.ts). Plain TypeScript: no Deno or npm imports here.

// Each person's backup may take this much (memes, stickers and GIFs; videos stay on the device).
export const STUDIO_LIMIT_BYTES = 200 * 1024 * 1024;
// One save (a .memestudio pack of one meme, sticker or GIF) may be at most this big.
export const STUDIO_ITEM_MAX_BYTES = 25 * 1024 * 1024;

export const STUDIO_KINDS = ['meme', 'sticker', 'gif'] as const;
export type StudioKind = (typeof STUDIO_KINDS)[number];

const ID = /^[A-Za-z0-9_.:-]{1,100}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export interface StudioPut {
  id: string;
  kind: StudioKind;
  name: string;
  updatedAt: string;
}

// The details of an upload, from the request's query (?id=&kind=&name=&updatedAt=), or why not.
export function readPut(q: URLSearchParams): StudioPut | string {
  const id = q.get('id') || '';
  const kind = q.get('kind') || '';
  const updatedAt = q.get('updatedAt') || '';
  if (!ID.test(id)) return 'Bad id.';
  if (!(STUDIO_KINDS as readonly string[]).includes(kind)) return 'Bad kind.';
  if (!updatedAt || Number.isNaN(Date.parse(updatedAt))) return 'Bad updatedAt.';
  const name = (q.get('name') || '').slice(0, 200);
  return { id, kind: kind as StudioKind, name, updatedAt: new Date(updatedAt).toISOString() };
}

export const validId = (id: unknown): id is string => typeof id === 'string' && ID.test(id);

// Where a person's save lives in the bucket. Each upload gets its own file (`upload`, a new random
// UUID), so a device downloading never gets half of an old one and half of a new one, and sending the
// same version again never touches the file the backup points to; the old file is deleted after the
// new row.
export function objectKey(userId: string, id: string, updatedAt: string, upload: string): string {
  if (!UUID.test(userId) || !ID.test(id) || !UUID.test(upload)) throw new Error('Bad key.');
  return `studio/${userId}/${id}/${Date.parse(updatedAt)}-${upload}.memestudio`;
}

export const userPrefix = (userId: string): string => {
  if (!UUID.test(userId)) throw new Error('Bad user.');
  return `studio/${userId}/`;
};

// An upload's bytes, or null when there are more than `max`: reads no further than that, whatever
// length the request claims (or when it claims none, sent in chunks), so a huge body never fills memory.
export async function readCapped(body: ReadableStream<Uint8Array> | null, max: number): Promise<ArrayBuffer | null> {
  if (!body) return new ArrayBuffer(0);
  const reader = body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.byteLength;
  }
  return out.buffer;
}

// Whether a save of `size` bytes fits: what the person uses now, less the save it replaces.
export function fits(usedBytes: number, replacedBytes: number, size: number): boolean {
  return size <= STUDIO_ITEM_MAX_BYTES && usedBytes - replacedBytes + size <= STUDIO_LIMIT_BYTES;
}

// Whether an incoming save is older than the one already backed up (another device saved it later),
// in which case it is not stored: the newest wins.
export const isStale = (incoming: string, existing: string | null | undefined): boolean =>
  Boolean(existing) && Date.parse(incoming) < Date.parse(existing as string);

// What the database's studio_put answers (migration 20261210190000_studio_put).
export interface StudioPutAnswer {
  ok: boolean;
  reason?: 'stale' | 'full';
  used?: number;
  updated_at?: string;
  replaced_key?: string | null;
}

// Whether a database error means nothing was written: one Postgres itself answered with (a five
// character SQLSTATE), other than a connection lost (08…) or shut down (57P…) part-way. Anything else,
// such as a reply that never arrived, may have come after the row was written.
export const wroteNothing = (error: { code?: string }): boolean =>
  /^[0-9A-Z]{5}$/.test(error.code || '') && !/^(08|57P)/.test(error.code || '');

// Stores one upload: its file at `key`, then its row, then deletes the file nothing points to any
// more (the one it replaced, or the new one if the row was refused). When it can't tell whether the
// row was written, the file stays: a file left over is better than a backup without its file.
export async function storeSave(
  key: string,
  steps: {
    upload: () => Promise<void>;
    record: () => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>;
    remove: (key: string) => Promise<void>;
  },
): Promise<StudioPutAnswer> {
  const remove = (k: string) => steps.remove(k).catch(() => {});
  try {
    await steps.upload();
  } catch (err) {
    await remove(key);
    throw err;
  }
  const { data, error } = await steps.record();
  if (error) {
    if (wroteNothing(error)) await remove(key);
    throw error;
  }
  const answer = data as StudioPutAnswer | null;
  if (!answer) throw new Error('studio_put answered nothing');
  if (!answer.ok) await remove(key);
  else if (answer.replaced_key && answer.replaced_key !== key) await remove(answer.replaced_key);
  return answer;
}

// When a deletion counts as made: now, but always after the version it deletes (a device's clock may
// be ahead of the server's), so every device holding that version deletes it.
export const deletionTime = (deleted: string, now = Date.now()): string =>
  new Date(Math.max(now, Date.parse(deleted) + 1)).toISOString();

// The keys and the next page's token in an S3 ListObjectsV2 reply.
export function parseList(xml: string): { keys: string[]; next: string | null } {
  const unescape = (s: string) =>
    s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const keys = [...xml.matchAll(/<Key>([\s\S]*?)<\/Key>/g)].map((m) => unescape(m[1]));
  const truncated = /<IsTruncated>true<\/IsTruncated>/.test(xml);
  const next = truncated ? /<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/.exec(xml)?.[1] ?? null : null;
  return { keys, next: next ? unescape(next) : null };
}

// A key as a URL path: each part encoded, the slashes kept.
export const keyPath = (key: string): string => key.split('/').map(encodeURIComponent).join('/');

// The browser origins the functions answer (CORS): the site, the Android app and local dev.
export const ORIGINS = new Set([
  'https://memelime.com',
  'https://www.memelime.com',
  'https://localhost',
  'capacitor://localhost',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
]);

export function corsHeaders(origin: string | null): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin && ORIGINS.has(origin) ? origin : 'https://memelime.com',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}
