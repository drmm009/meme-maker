// Cloud backup of My Studio: while someone is signed in, the memes, stickers and GIFs saved on this
// device sync with their account, so every device they sign in on has them all. Videos stay on the
// device. The server side is supabase/functions/studio-sync (files in the private R2 bucket, 200 MB
// a person) and the studio_items table (one row per save, a deleted save kept as a marker).
//
// A sync (syncStudio):
//   1. sends the deletions made here since the last sync;
//   2. pulls what changed in the account since the last look (rows by changed_at, with a few minutes
//      of overlap): a save deleted elsewhere is deleted here, a newer one downloaded;
//   3. uploads every save here whose updatedAt the account doesn't have yet (each as a one-save
//      .memestudio pack, model/studioBackup). The newest version of a save wins.
// What this device and the account agree on is kept in localStorage (memelime_sync_v1), per person;
// signing in as someone else starts afresh, and saves already here are added to their account.
import { useSyncExternalStore } from 'react';
import { SUPABASE_KEY, SUPABASE_URL } from './config';
import { accountSession } from './auth';
import { idbDeleteMeme, idbGetAllMemes, idbGetMeme, idbPutMeme } from '../../utils/galleryStore';
import { migrateGalleryRecord } from '../../model/galleryRecord';
import type { GalleryRecord } from '../../model/galleryRecord';
import { packBackup, readBackup } from '../../model/studioBackup';

const STATE_KEY = 'memelime_sync_v1';
// Rows are read again from a little before the last one seen, so one written while we read isn't missed.
const OVERLAP_MS = 5 * 60 * 1000;
const PAGE = 500;

export interface SyncState {
  user: string;
  // The newest changed_at seen in the account.
  cursor: string | null;
  // Each save's updatedAt that this device and the account both have.
  known: Record<string, string>;
  // Saves deleted here that the account hasn't heard about yet.
  deletes: string[];
  // Saves too big to back up (25 MB a save), by the updatedAt that was refused.
  tooBig: Record<string, string>;
}

export interface StudioRow {
  id: string;
  kind: string;
  name: string;
  updated_at: string;
  deleted: boolean;
  changed_at: string;
}

export type SyncPhase = 'off' | 'syncing' | 'synced' | 'full' | 'error';

export interface SyncStatus {
  phase: SyncPhase;
  used: number | null;
  limit: number | null;
  // Saves too big to back up.
  tooBig: number;
  lastSynced: number | null;
}

// ---- State on this device ----

const fresh = (user: string): SyncState => ({ user, cursor: null, known: {}, deletes: [], tooBig: {} });

export function loadState(user: string): SyncState {
  try {
    const raw = JSON.parse(localStorage.getItem(STATE_KEY) || 'null');
    if (raw && raw.user === user && typeof raw.known === 'object') {
      return { ...fresh(user), ...raw, deletes: Array.isArray(raw.deletes) ? raw.deletes : [], tooBig: raw.tooBig || {} };
    }
  } catch {
    // Unreadable: start afresh.
  }
  return fresh(user);
}

function saveState(state: SyncState) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: the next sync works it out again.
  }
}

// The state of the sync now running, so a delete made meanwhile joins it rather than being written
// over when it saves; and a count of sign-outs, so a sync that outlives one saves nothing more.
let activeState: SyncState | null = null;
let generation = 0;

// On sign-out (and account deletion): forget what the account had. Saves on the device stay.
export function resetStudioSync() {
  generation += 1;
  activeState = null;
  try {
    localStorage.removeItem(STATE_KEY);
  } catch {
    // Nothing kept.
  }
  setStatus({ phase: 'off', used: null, limit: null, tooBig: 0, lastSynced: null });
}

// ---- Status, for My Studio's card and the account sheet ----

let status: SyncStatus = { phase: 'off', used: null, limit: null, tooBig: 0, lastSynced: null };
const listeners = new Set<() => void>();

function setStatus(next: Partial<SyncStatus>) {
  status = { ...status, ...next };
  listeners.forEach((fn) => fn());
}

export const getSyncStatus = (): SyncStatus => status;

export function useStudioSync(): SyncStatus {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    getSyncStatus,
    getSyncStatus
  );
}

// ---- What to do: the decisions, kept apart from the network so they can be tested ----

export interface Plan {
  // Saves to delete here (deleted in the account, not changed here since).
  remove: string[];
  // Saves to download (newer in the account, or not here).
  download: string[];
  // Saves both sides already have at the same version.
  agree: Record<string, string>;
  cursor: string | null;
}

export function planPull(rows: StudioRow[], local: Map<string, string>, cursor: string | null): Plan {
  const plan: Plan = { remove: [], download: [], agree: {}, cursor };
  for (const row of rows) {
    if (!plan.cursor || Date.parse(row.changed_at) > Date.parse(plan.cursor)) plan.cursor = row.changed_at;
    const here = local.get(row.id);
    if (row.deleted) {
      if (here !== undefined && Date.parse(here) <= Date.parse(row.updated_at)) plan.remove.push(row.id);
    } else if (here === undefined || Date.parse(here) < Date.parse(row.updated_at)) {
      plan.download.push(row.id);
    } else if (Date.parse(here) === Date.parse(row.updated_at)) {
      plan.agree[row.id] = here;
    }
  }
  return plan;
}

// The saves here to upload: changed since the account last had them, not waiting to be deleted, and
// not already refused as too big at this version.
export function planPush(local: { id: string; updatedAt: string }[], state: SyncState): string[] {
  const deleting = new Set(state.deletes);
  return local
    .filter((r) => state.known[r.id] !== r.updatedAt && !deleting.has(r.id) && state.tooBig[r.id] !== r.updatedAt)
    .map((r) => r.id);
}

// ---- Talking to the backend ----

class SyncError extends Error {
  constructor(message: string, readonly status: number, readonly body: Record<string, unknown> = {}) {
    super(message);
  }
}

async function call(token: string, action: string, init: { query?: Record<string, string>; json?: unknown; body?: Blob } = {}) {
  const q = new URLSearchParams({ action, ...(init.query || {}) });
  const res = await fetch(`${SUPABASE_URL}/functions/v1/studio-sync?${q}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': init.body ? 'application/octet-stream' : 'application/json',
    },
    body: init.body ?? (init.json === undefined ? undefined : JSON.stringify(init.json)),
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new SyncError(String(body.error || res.status), res.status, body);
  return body;
}

const usage = (body: Record<string, unknown>) =>
  typeof body.used === 'number' ? { used: body.used, limit: typeof body.limit === 'number' ? body.limit : null } : {};

async function changedRows(token: string, since: string | null): Promise<StudioRow[]> {
  const rows: StudioRow[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const q = new URLSearchParams({ select: 'id,kind,name,updated_at,deleted,changed_at', order: 'changed_at.asc,id.asc', limit: String(PAGE), offset: String(offset) });
    if (since) q.set('changed_at', `gt.${since}`);
    const res = await fetch(`${SUPABASE_URL}/rest/v1/studio_items?${q}`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new SyncError(`list ${res.status}`, res.status);
    const page = (await res.json()) as StudioRow[];
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

// Downloads those saves to this device, but not one deleted here meanwhile (`skip`). A save that
// can't be read (a damaged file, or one made by a newer version of the app) is passed over, so it
// doesn't stop the rest of the sync; it comes down when it next changes, or the app is updated.
export async function download(token: string, ids: string[], skip: (id: string) => boolean = () => false): Promise<GalleryRecord[]> {
  const got: GalleryRecord[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    const { links } = (await call(token, 'links', { json: { ids: ids.slice(i, i + 50) } })) as { links?: Record<string, string> };
    for (const [id, url] of Object.entries(links || {})) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const pack = await readBackup(await res.blob());
        const record = migrateGalleryRecord(pack.gallery[0]);
        if (record && record.id === id && !skip(id)) {
          await idbPutMeme(record);
          got.push(record);
        }
      } catch (err) {
        if (import.meta.env?.DEV) console.warn('[studio sync] skipped', id, err);
      }
    }
  }
  return got;
}

// ---- Syncing ----

let running: Promise<boolean> | null = null;
let again = false;
const pulledListeners = new Set<() => void>();

// Called when a sync changed the saves on this device (App lists them again).
export function onStudioPulled(fn: () => void): () => void {
  pulledListeners.add(fn);
  return () => pulledListeners.delete(fn);
}

// A save deleted here: tell the account this device syncs with at its next sync. Without one (never
// signed in, or signed out since), there's nobody to tell.
export function noteStudioDeleted(id: string) {
  let user = '';
  try {
    user = JSON.parse(localStorage.getItem(STATE_KEY) || 'null')?.user || '';
  } catch {
    user = '';
  }
  if (!user) return;
  // During a sync, into its own state, which it saves as it goes (and sends the delete next round).
  const state = activeState && activeState.user === user ? activeState : loadState(user);
  if (!state.deletes.includes(id)) state.deletes.push(id);
  delete state.known[id];
  saveState(state);
}

// Syncs now (or once more after the sync already going), and resolves whether saves here changed.
export function syncStudio(): Promise<boolean> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    let changed = false;
    do {
      again = false;
      changed = (await syncOnce()) || changed;
    } while (again);
    return changed;
  })().finally(() => {
    running = null;
  });
  return running;
}

async function syncOnce(): Promise<boolean> {
  let session: { token: string; userId: string } | null = null;
  try {
    session = await accountSession();
  } catch {
    session = null;
  }
  if (!session) {
    setStatus({ phase: 'off' });
    return false;
  }
  const { token, userId } = session;
  const state = loadState(userId);
  // Saved only while still signed in as when it started (resetStudioSync counts sign-outs).
  const gen = generation;
  const save = () => {
    if (gen === generation) saveState(state);
  };
  activeState = state;
  const deletedHere = (id: string) => state.deletes.includes(id);
  save();
  let changed = false;
  setStatus({ phase: 'syncing' });
  try {
    // 1. Deletions made here.
    for (const id of [...state.deletes]) {
      setStatus(usage(await call(token, 'delete', { json: { id } })));
      state.deletes = state.deletes.filter((d) => d !== id);
      delete state.known[id];
      save();
    }

    // 2. What changed in the account.
    const since = state.cursor ? new Date(Date.parse(state.cursor) - OVERLAP_MS).toISOString() : null;
    const rows = await changedRows(token, since);
    const localNow = await idbGetAllMemes();
    const plan = planPull(rows, new Map(localNow.map((r) => [r.id, r.updatedAt])), state.cursor);
    for (const id of plan.remove) {
      await idbDeleteMeme(id);
      delete state.known[id];
      changed = true;
    }
    Object.assign(state.known, plan.agree);
    for (const record of await download(token, plan.download, deletedHere)) {
      state.known[record.id] = record.updatedAt;
      changed = true;
    }
    state.cursor = plan.cursor;
    save();

    // 3. Saves here the account doesn't have yet.
    const local = changed ? await idbGetAllMemes() : localNow;
    let full = false;
    for (const id of planPush(local, state)) {
      const record = await idbGetMeme(id);
      if (!record) continue;
      const pack = packBackup({ createdAt: new Date().toISOString(), gallery: [record], videos: [], media: [] });
      try {
        const body = await call(token, 'put', {
          query: { id: record.id, kind: record.kind, name: record.name || '', updatedAt: record.updatedAt },
          body: pack,
        });
        state.known[id] = record.updatedAt;
        delete state.tooBig[id];
        setStatus(usage(body));
      } catch (err) {
        if (!(err instanceof SyncError)) throw err;
        if (err.status === 409) {
          // A newer version is in the account: take it. If that newer version is a deletion, this
          // older copy stays here only, and isn't offered again until it changes.
          const newer = await download(token, [id], deletedHere);
          for (const r of newer) {
            state.known[r.id] = r.updatedAt;
            changed = true;
          }
          if (!newer.length) state.known[id] = record.updatedAt;
        } else if (err.status === 413 && err.body.error === 'too-big') {
          state.tooBig[id] = record.updatedAt;
        } else if (err.status === 413) {
          full = true;
          setStatus(usage(err.body));
          break;
        } else {
          throw err;
        }
      }
      save();
    }
    save();
    if (status.used === null) setStatus(usage(await call(token, 'usage')));
    setStatus({ phase: full ? 'full' : 'synced', tooBig: Object.keys(state.tooBig).length, lastSynced: Date.now() });
  } catch (err) {
    if (import.meta.env?.DEV) console.warn('[studio sync]', err);
    save();
    setStatus({ phase: 'error' });
  }
  if (activeState === state) activeState = null;
  if (changed) pulledListeners.forEach((fn) => fn());
  return changed;
}

// ---- When to sync ----

let timer: ReturnType<typeof setTimeout> | null = null;

// A sync soon (after a save or a delete, a few of them in a row make one sync).
export function requestStudioSync(delayMs = 1500) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    syncStudio().catch(() => {});
  }, delayMs);
}
