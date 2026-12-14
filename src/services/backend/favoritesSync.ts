// Starred templates (utils/favorites) follow a signed-in person to every device, through the
// favorites table (one row per person and template id; each person reads, adds and removes only
// their own: migration 20261130120000_catalog.sql).
//
// A three-way merge with what this device and the account last agreed on (localStorage
// memelime_fav_sync_v1, per person): a star added on either side is added to the other, a star
// removed on either side is removed from the other; the first sync on a device joins both lists.
// Ids the table can't hold (its check: letters, digits and :_.- up to 100) stay on the device only.
import { SUPABASE_KEY, SUPABASE_URL } from './config';
import { accountSession } from './auth';
import { readFavorites, writeFavorites } from '../../utils/favorites';

const STATE_KEY = 'memelime_fav_sync_v1';
const ID = /^[A-Za-z0-9:_.-]{1,100}$/;
export const syncableId = (id: string): boolean => ID.test(id);

export interface FavoritesMerge {
  // The list for this device.
  local: string[];
  // Changes for the account.
  add: string[];
  remove: string[];
  // What both will then have (syncable ids only).
  agreed: string[];
}

export function mergeFavorites(local: string[], remote: string[], agreed: string[] | null): FavoritesMerge {
  const mine = new Set(local);
  const theirs = new Set(remote);
  const before = new Set(agreed ?? []);
  const first = agreed === null;
  const add: string[] = [];
  const remove: string[] = [];
  const next = new Set(local);
  // Starred here since the last sync (or everything, the first time): to the account.
  for (const id of local) if (syncableId(id) && !theirs.has(id) && (first || !before.has(id))) add.push(id);
  // Unstarred here since the last sync: from the account.
  if (!first) for (const id of before) if (!mine.has(id) && theirs.has(id)) remove.push(id);
  // Starred elsewhere: here. Unstarred elsewhere: from here.
  for (const id of remote) if (!mine.has(id) && (first || !before.has(id))) next.add(id);
  if (!first) for (const id of before) if (!theirs.has(id) && mine.has(id)) next.delete(id);
  const agreedNext = [...next].filter(syncableId);
  return { local: [...next], add, remove, agreed: agreedNext };
}

// The agreement to keep when the list here changed while a sync ran (so the merged list wasn't
// written here). The account already has this round's changes, so the agreement must say so, or the
// next round reads a star the account just took from here as one starred elsewhere and brings back a
// star unstarred meanwhile. Kept: the stars the list here had when the sync began that the account
// now has, and those unstarred elsewhere not yet taken off this list (so the next round still does).
export function agreedAfterRace(before: string[], remote: string[], merge: FavoritesMerge, agreed: string[] | null): string[] {
  const account = new Set(remote);
  merge.add.forEach((id) => account.add(id));
  merge.remove.forEach((id) => account.delete(id));
  const theirs = new Set(remote);
  const kept = new Set(before.filter((id) => syncableId(id) && account.has(id)));
  for (const id of agreed ?? []) if (!theirs.has(id)) kept.add(id);
  return [...kept];
}

function loadAgreed(user: string): string[] | null {
  try {
    const raw = JSON.parse(localStorage.getItem(STATE_KEY) || 'null');
    return raw && raw.user === user && Array.isArray(raw.agreed) ? raw.agreed : null;
  } catch {
    return null;
  }
}

function saveAgreed(user: string, agreed: string[]) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify({ user, agreed }));
  } catch {
    // Storage full or blocked: the next sync starts by joining the lists again, which loses nothing.
  }
}

export function resetFavoritesSync() {
  try {
    localStorage.removeItem(STATE_KEY);
  } catch {
    // Nothing kept.
  }
}

const headers = (token: string, extra: Record<string, string> = {}) => ({
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${token}`,
  ...extra,
});

async function remoteList(token: string): Promise<string[]> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/favorites?select=template_id`, { headers: headers(token) });
  if (!res.ok) throw new Error(`favorites ${res.status}`);
  return ((await res.json()) as { template_id: string }[]).map((r) => r.template_id);
}

async function addRemote(token: string, ids: string[]) {
  if (!ids.length) return;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/favorites`, {
    method: 'POST',
    headers: headers(token, { 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=minimal' }),
    body: JSON.stringify(ids.map((template_id) => ({ template_id }))),
  });
  if (!res.ok) throw new Error(`favorites add ${res.status}`);
}

async function removeRemote(token: string, ids: string[]) {
  for (let i = 0; i < ids.length; i += 50) {
    const list = ids.slice(i, i + 50).map((id) => `"${id}"`).join(',');
    const res = await fetch(`${SUPABASE_URL}/rest/v1/favorites?template_id=in.(${encodeURIComponent(list)})`, {
      method: 'DELETE',
      headers: headers(token, { Prefer: 'return=minimal' }),
    });
    if (!res.ok) throw new Error(`favorites remove ${res.status}`);
  }
}

let running: Promise<void> | null = null;
let again = false;

// Syncs now (or once more after the sync already going). Quietly does nothing when signed out or
// offline; the next sync catches up.
export function syncFavorites(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await syncOnce();
    } while (again);
  })().finally(() => {
    running = null;
  });
  return running;
}

async function syncOnce() {
  try {
    const session = await accountSession();
    if (!session) return;
    const before = readFavorites();
    const remote = await remoteList(session.token);
    const agreed = loadAgreed(session.userId);
    const merge = mergeFavorites(before, remote, agreed);
    await addRemote(session.token, merge.add);
    await removeRemote(session.token, merge.remove);
    if (readFavorites().join('\n') !== before.join('\n')) {
      // Starred or unstarred while this sync ran: leave the list here as it is, record what the
      // account now has (agreedAfterRace), and go again.
      saveAgreed(session.userId, agreedAfterRace(before, remote, merge, agreed));
      again = true;
      return;
    }
    writeFavorites(merge.local, true);
    saveAgreed(session.userId, merge.agreed);
  } catch (err) {
    if (import.meta.env?.DEV) console.warn('[favorites sync]', err);
  }
}

let timer: ReturnType<typeof setTimeout> | null = null;

// A sync soon (after a star; a few in a row make one sync).
export function requestFavoritesSync(delayMs = 1200) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    syncFavorites().catch(() => {});
  }, delayMs);
}
