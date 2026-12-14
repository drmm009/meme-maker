// @vitest-environment jsdom
// Cloud backup's sync engine: its decisions, then whole syncs between two devices against a pretend
// backend (the studio_items rows and the bucket in memory; no network).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { GalleryRecord } from '../../model/galleryRecord';

const USER = '0f8e7c1a-1234-4abc-8def-0123456789ab';

// The device's gallery (galleryStore), swappable between two "devices".
const device = vi.hoisted(() => ({ memes: new Map<string, unknown>() }));
vi.mock('../../utils/galleryStore', () => ({
  idbGetAllMemes: async () => [...device.memes.values()],
  idbGetMeme: async (id: string) => device.memes.get(id) ?? null,
  idbPutMeme: async (r: { id: string }) => void device.memes.set(r.id, r),
  idbDeleteMeme: async (id: string) => void device.memes.delete(id),
}));
vi.mock('./auth', () => ({ accountSession: async () => ({ token: 'user-token', userId: USER }) }));
vi.mock('./config', () => ({ SUPABASE_URL: 'https://example.supabase.co', SUPABASE_KEY: 'sb_publishable_test' }));

// The backend: rows and files.
interface Row {
  id: string;
  kind: string;
  name: string;
  updated_at: string;
  deleted: boolean;
  changed_at: string;
  bytes: number;
  file: Blob | null;
}
let rows: Map<string, Row>;
let clock: number;
let limit: number;
const tick = () => new Date((clock += 1000)).toISOString();
const used = () => [...rows.values()].reduce((n, r) => n + (r.deleted ? 0 : r.bytes), 0);

async function backend(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = new URL(String(input));
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
  if (url.hostname === 'files.example') {
    // Node's Response can't carry jsdom's Blob, so the file comes back as it is.
    const file = rows.get(url.pathname.slice(1))?.file;
    return { ok: Boolean(file), status: file ? 200 : 404, blob: async () => file } as unknown as Response;
  }
  if (url.pathname === '/rest/v1/studio_items') {
    const since = url.searchParams.get('changed_at')?.replace(/^gt\./, '');
    const list = [...rows.values()]
      .filter((r) => !since || Date.parse(r.changed_at) > Date.parse(since))
      .sort((a, b) => Date.parse(a.changed_at) - Date.parse(b.changed_at))
      .map(({ id, kind, name, updated_at, deleted, changed_at }) => ({ id, kind, name, updated_at, deleted, changed_at }));
    return json(200, list);
  }
  const q = url.searchParams;
  const action = q.get('action');
  if (action === 'put') {
    const id = q.get('id') as string;
    const updatedAt = new Date(q.get('updatedAt') as string).toISOString();
    const before = rows.get(id);
    if (before && Date.parse(updatedAt) < Date.parse(before.updated_at)) return json(409, { error: 'stale' });
    const file = init?.body as Blob;
    if (file.size > 10_000) return json(413, { error: 'too-big' });
    if (used() - (before && !before.deleted ? before.bytes : 0) + file.size > limit) return json(413, { error: 'full', used: used(), limit });
    rows.set(id, { id, kind: q.get('kind') as string, name: q.get('name') as string, updated_at: updatedAt, deleted: false, changed_at: tick(), bytes: file.size, file });
    return json(200, { ok: true, used: used(), limit });
  }
  const body = JSON.parse(String(init?.body || '{}'));
  if (action === 'delete') {
    const r = rows.get(body.id);
    if (r) rows.set(body.id, { ...r, deleted: true, bytes: 0, file: null, updated_at: new Date(Math.max(clock, Date.parse(r.updated_at) + 1)).toISOString(), changed_at: tick() });
    return json(200, { ok: true, used: used(), limit });
  }
  if (action === 'links') {
    const links: Record<string, string> = {};
    for (const id of body.ids) if (rows.get(id)?.file) links[id] = `https://files.example/${id}`;
    return json(200, { links });
  }
  if (action === 'usage') return json(200, { used: used(), limit });
  return json(400, { error: 'Unknown action.' });
}

const meme = (id: string, updatedAt: string, extra: Partial<GalleryRecord> = {}): GalleryRecord => ({
  version: 4,
  kind: 'meme',
  id,
  name: `Meme ${id}`,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt,
  thumbnailUrl: 'data:image/jpeg;base64,AAAA',
  imageBlob: new Blob([`picture ${id} ${updatedAt}`], { type: 'image/png' }),
  rawImageUrl: null,
  captions: [],
  stickers: [],
  imageLayers: [],
  ...extra,
});

let sync: typeof import('./studioSync');

// Two devices: each its own gallery and its own sync state (localStorage).
const devices: Record<'phone' | 'laptop', { memes: Map<string, unknown>; storage: string | null }> = {
  phone: { memes: new Map(), storage: null },
  laptop: { memes: new Map(), storage: null },
};
async function on(name: 'phone' | 'laptop', run: () => Promise<unknown>) {
  const d = devices[name];
  device.memes = d.memes;
  if (d.storage === null) localStorage.removeItem('memelime_sync_v1');
  else localStorage.setItem('memelime_sync_v1', d.storage);
  await run();
  d.storage = localStorage.getItem('memelime_sync_v1');
}
const ids = (name: 'phone' | 'laptop') => [...devices[name].memes.keys()].sort();

beforeEach(async () => {
  vi.resetModules();
  sync = await import('./studioSync');
  rows = new Map();
  clock = Date.parse('2026-12-01T09:00:00Z');
  limit = 200 * 1024 * 1024;
  devices.phone = { memes: new Map(), storage: null };
  devices.laptop = { memes: new Map(), storage: null };
  vi.stubGlobal('fetch', vi.fn(backend));
});

describe('planPull', () => {
  it('downloads what is newer or missing, deletes what was deleted, and moves the cursor', () => {
    const local = new Map([
      ['a', '2026-12-01T10:00:00.000Z'],
      ['b', '2026-12-01T10:00:00.000Z'],
      ['c', '2026-12-01T12:00:00.000Z'],
      ['d', '2026-12-01T10:00:00.000Z'],
    ]);
    const row = (id: string, updated_at: string, deleted = false, changed_at = '2026-12-01T13:00:00.000Z') => ({ id, kind: 'meme', name: id, updated_at, deleted, changed_at });
    const plan = sync.planPull(
      [
        row('a', '2026-12-01T11:00:00.000Z'),
        row('b', '2026-12-01T11:00:00.000Z', true),
        row('c', '2026-12-01T11:00:00.000Z', true, '2026-12-01T14:00:00.000Z'),
        row('d', '2026-12-01T10:00:00.000Z'),
        row('e', '2026-12-01T09:00:00.000Z'),
      ],
      local,
      null
    );
    expect(plan.download).toEqual(['a', 'e']);
    // c was changed here after it was deleted elsewhere: it stays, and will be backed up again.
    expect(plan.remove).toEqual(['b']);
    expect(plan.agree).toEqual({ d: '2026-12-01T10:00:00.000Z' });
    expect(plan.cursor).toBe('2026-12-01T14:00:00.000Z');
  });
});

describe('planPush', () => {
  it('uploads saves the account lacks, but not ones being deleted or refused as too big', () => {
    const state = { user: USER, cursor: null, known: { a: 't1' }, deletes: ['c'], tooBig: { d: 't1' } };
    const local = [{ id: 'a', updatedAt: 't1' }, { id: 'b', updatedAt: 't1' }, { id: 'c', updatedAt: 't1' }, { id: 'd', updatedAt: 't1' }, { id: 'a2', updatedAt: 't2' }];
    expect(sync.planPush(local, state)).toEqual(['b', 'a2']);
    expect(sync.planPush([{ id: 'd', updatedAt: 't2' }], state)).toEqual(['d']);
  });
});

describe('syncing two devices', () => {
  it('backs up the phone\'s saves, brings them to the laptop, and spreads edits and deletions', async () => {
    devices.phone.memes.set('m1', meme('m1', '2026-12-01T10:00:00.000Z'));
    devices.phone.memes.set('m2', meme('m2', '2026-12-01T10:00:00.000Z', { kind: 'sticker' }));
    await on('phone', () => sync.syncStudio());
    expect([...rows.keys()].sort()).toEqual(['m1', 'm2']);
    expect(sync.getSyncStatus()).toMatchObject({ phase: 'synced', used: used(), limit });

    const pulled = vi.fn();
    sync.onStudioPulled(pulled);
    await on('laptop', () => sync.syncStudio());
    expect(ids('laptop')).toEqual(['m1', 'm2']);
    expect(pulled).toHaveBeenCalledTimes(1);
    const copy = devices.laptop.memes.get('m2') as GalleryRecord;
    expect(copy.kind).toBe('sticker');
    expect(await copy.imageBlob?.text()).toBe('picture m2 2026-12-01T10:00:00.000Z');

    // Edited on the laptop: the phone gets the new version.
    devices.laptop.memes.set('m1', meme('m1', '2026-12-01T11:00:00.000Z', { name: 'Edited' }));
    await on('laptop', () => sync.syncStudio());
    await on('phone', () => sync.syncStudio());
    expect((devices.phone.memes.get('m1') as GalleryRecord).name).toBe('Edited');

    // Deleted on the phone: gone from the account and the laptop.
    await on('phone', async () => {
      sync.noteStudioDeleted('m2');
      devices.phone.memes.delete('m2');
      await sync.syncStudio();
    });
    expect(rows.get('m2')?.deleted).toBe(true);
    await on('laptop', () => sync.syncStudio());
    expect(ids('laptop')).toEqual(['m1']);

    // Nothing new: a sync uploads and downloads nothing.
    const calls = vi.mocked(fetch).mock.calls.length;
    await on('laptop', () => sync.syncStudio());
    const after = vi.mocked(fetch).mock.calls.slice(calls).map(([u]) => new URL(String(u)).searchParams.get('action') ?? 'list');
    expect(after).toEqual(['list']);
  });

  it('takes the account\'s newer version when an older one is uploaded', async () => {
    rows.set('m1', { id: 'm1', kind: 'meme', name: 'Newer', updated_at: '2026-12-01T12:00:00.000Z', deleted: false, changed_at: tick(), bytes: 10, file: null });
    const newer = meme('m1', '2026-12-01T12:00:00.000Z', { name: 'Newer' });
    const { packBackup } = await import('../../model/studioBackup');
    rows.get('m1')!.file = packBackup({ createdAt: '', gallery: [newer], videos: [], media: [] });
    // The phone's own copy is older but it believes the account doesn't have it.
    devices.phone.memes.set('m1', meme('m1', '2026-12-01T08:00:00.000Z', { name: 'Older' }));
    devices.phone.storage = JSON.stringify({ user: USER, cursor: '2026-12-02T00:00:00.000Z', known: {}, deletes: [], tooBig: {} });
    await on('phone', () => sync.syncStudio());
    expect((devices.phone.memes.get('m1') as GalleryRecord).name).toBe('Newer');
  });

  it('stops at the limit, and skips a save too big to back up', async () => {
    const { packBackup } = await import('../../model/studioBackup');
    const one = packBackup({ createdAt: new Date().toISOString(), gallery: [meme('a', '2026-12-01T10:00:00.000Z')], videos: [], media: [] }).size;
    limit = Math.round(one * 1.5);
    devices.phone.memes.set('big', meme('big', '2026-12-01T10:00:00.000Z', { imageBlob: new Blob(['x'.repeat(20_000)]) }));
    devices.phone.memes.set('a', meme('a', '2026-12-01T10:00:00.000Z'));
    devices.phone.memes.set('b', meme('b', '2026-12-01T10:00:00.000Z'));
    await on('phone', () => sync.syncStudio());
    expect(rows.has('big')).toBe(false);
    expect(rows.size).toBe(1);
    expect(sync.getSyncStatus()).toMatchObject({ phase: 'full', tooBig: 1 });
  });

  it('keeps a delete made while a sync is uploading, and sends it', async () => {
    devices.phone.memes.set('m1', meme('m1', '2026-12-01T10:00:00.000Z'));
    devices.phone.memes.set('m2', meme('m2', '2026-12-01T10:00:00.000Z'));
    await on('phone', () => sync.syncStudio());
    // An edit to upload; while it uploads, m2 is deleted on the phone (as App does).
    devices.phone.memes.set('m1', meme('m1', '2026-12-01T11:00:00.000Z'));
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (new URL(String(input)).searchParams.get('action') === 'put') {
        sync.noteStudioDeleted('m2');
        devices.phone.memes.delete('m2');
        vi.mocked(fetch).mockImplementation(backend);
      }
      return backend(input, init);
    });
    await on('phone', async () => {
      await sync.syncStudio();
      // The sync App asks for after the delete.
      await sync.syncStudio();
    });
    expect(rows.get('m2')?.deleted).toBe(true);
    expect(JSON.parse(devices.phone.storage as string).deletes).toEqual([]);
  });

  it('passes over a save it can\'t read, and syncs the rest', async () => {
    const { packBackup } = await import('../../model/studioBackup');
    rows.set('bad', { id: 'bad', kind: 'meme', name: 'Bad', updated_at: '2026-12-01T10:00:00.000Z', deleted: false, changed_at: tick(), bytes: 5, file: new Blob(['not a backup']) });
    const good = meme('good', '2026-12-01T10:00:00.000Z');
    rows.set('good', { id: 'good', kind: 'meme', name: 'Good', updated_at: good.updatedAt, deleted: false, changed_at: tick(), bytes: 5, file: packBackup({ createdAt: '', gallery: [good], videos: [], media: [] }) });
    devices.laptop.memes.set('mine', meme('mine', '2026-12-01T10:00:00.000Z'));
    await on('laptop', () => sync.syncStudio());
    expect(ids('laptop')).toEqual(['good', 'mine']);
    expect(rows.has('mine')).toBe(true);
    expect(sync.getSyncStatus().phase).toBe('synced');
  });

  it('saves nothing more once signed out during a sync', async () => {
    devices.phone.memes.set('a', meme('a', '2026-12-01T10:00:00.000Z'));
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (new URL(String(input)).searchParams.get('action') === 'put') sync.resetStudioSync();
      return backend(input, init);
    });
    await on('phone', () => sync.syncStudio());
    expect(devices.phone.storage).toBeNull();
  });

  it('says it is paused when the backend can\'t be reached, and forgets the account on sign-out', async () => {
    devices.phone.memes.set('a', meme('a', '2026-12-01T10:00:00.000Z'));
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError('offline'));
    await on('phone', () => sync.syncStudio());
    expect(sync.getSyncStatus().phase).toBe('error');
    sync.resetStudioSync();
    expect(localStorage.getItem('memelime_sync_v1')).toBeNull();
    expect(sync.getSyncStatus().phase).toBe('off');
  });
});
