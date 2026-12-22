// Auto-saved image editor draft in IndexedDB, in its own database so the gallery's is untouched.
// DB: meme-creator-image / store: drafts (one record per editor mode: 'current' for the full editor,
// 'current-<mode>' for a focused maker such as 'current-sticker'), and the few drafts before it
// ('recent-<draft id>-<savedAt>', RECENT_DRAFTS of them): a new session's first save moves the
// draft it replaces there rather than losing it. Pictures that only exist as
// blob: URLs die with the page, so their Blobs are saved in the record too. The same database keeps
// the memes saved on purpose (store: projects): projects to come back to and templates to reuse.
import { HISTORY_FIELDS } from '../components/editor/store/useMemeEditorStore';
import { canvasAspectOf } from '../components/canvas/layout/canvasSize';
import type { EditorMode } from '../components/editor/editorModes';
import { keepsPrevious, overflowDrafts } from './draftHistory';
import type { DraftSession } from './draftHistory';

const DB_NAME = 'meme-creator-image';
const DB_VERSION = 2;
const DRAFTS = 'drafts';
const PROJECTS = 'projects';
const DRAFT_ID = 'current';

// Each mode keeps its own draft, so a sticker in progress never offers itself in the full editor.
export const draftId = (mode: EditorMode = 'full'): string => (mode === 'full' ? DRAFT_ID : `${DRAFT_ID}-${mode}`);

export const MEME_DRAFT_VERSION = 1;

// The document fields a draft keeps: everything undo restores, plus the canvas settings.
export const DRAFT_FIELDS: string[] = [...HISTORY_FIELDS, 'slotImages', 'slotTransforms', 'aspectRatio', 'canvasBgColor', 'canvasBgGradient', 'imageFilters'];

export type MemeDraftDocument = Record<string, unknown>;

export interface MemeDraft {
  id: string;
  version: number;
  savedAt: number;
  document: MemeDraftDocument;
  // Blobs of the document's blob: URLs, by URL.
  media: Record<string, Blob>;
}

// blob:<origin>/<id> (an opaque origin is "null"), so a caption that merely starts with "blob:" is left alone.
const isBlobUrl = (u: unknown): u is string => typeof u === 'string' && /^blob:(?:[a-z][a-z0-9+.-]*:\/\/|null\/)\S+$/i.test(u);

// A copy of `value` IndexedDB can store: plain objects, arrays, primitives and Blobs. Functions,
// DOM nodes and other class instances (a template's loaded image, say) are left out.
export const plainCopy = (value: unknown): unknown => {
  if (typeof value === 'function' || typeof value === 'symbol') return undefined;
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Blob) return value;
  if (Array.isArray(value)) return value.map(plainCopy);
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    const copy = plainCopy(v);
    if (copy !== undefined) out[k] = copy;
  }
  return out;
};

// Every string in `value` passed through `fn` (objects and arrays are copied, the rest kept).
export const mapStrings = (value: unknown, fn: (s: string) => unknown): unknown => {
  if (typeof value === 'string') return fn(value);
  if (Array.isArray(value)) return value.map((v) => mapStrings(v, fn));
  if (value && typeof value === 'object' && !(value instanceof Blob)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mapStrings(v, fn)]));
  }
  return value;
};

export const collectBlobUrls = (value: unknown): string[] => {
  const urls = new Set<string>();
  mapStrings(value, (s) => {
    if (isBlobUrl(s)) urls.add(s);
    return s;
  });
  return [...urls];
};

// The editor state's document, ready to store.
// (`state` is the editor store's state: its document fields are read by name.)
export const documentFromState = (state: object): MemeDraftDocument =>
  plainCopy(Object.fromEntries(DRAFT_FIELDS.map((k) => [k, (state as Record<string, unknown>)[k]]))) as MemeDraftDocument;

// How many layers the document has (for the restore offer).
export const layerCount = (doc: MemeDraftDocument): number =>
  ['captions', 'stickers', 'imageLayers'].reduce((n, k) => n + (Array.isArray(doc[k]) ? (doc[k] as unknown[]).length : 0), 0);

// The saved document with fresh URLs for its stored pictures (a picture whose Blob is missing
// becomes null).
export const restoreDocument = (draft: Pick<MemeDraft, 'document' | 'media'>, makeUrl: (blob: Blob) => string): MemeDraftDocument => {
  const fresh = new Map<string, string>();
  for (const [url, blob] of Object.entries(draft.media || {})) if (blob) fresh.set(url, makeUrl(blob));
  const doc = mapStrings(draft.document, (s) => (isBlobUrl(s) ? fresh.get(s) ?? null : s)) as MemeDraftDocument;
  // A sticker draft from before 2026-12 kept its square as the number 1.
  return doc.aspectRatio === undefined ? doc : { ...doc, aspectRatio: canvasAspectOf(doc.aspectRatio) };
};

let dbPromise: Promise<IDBDatabase> | null = null;
const openDB = (): Promise<IDBDatabase> => {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('IndexedDB unavailable'));
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(DRAFTS)) req.result.createObjectStore(DRAFTS, { keyPath: 'id' });
        if (!req.result.objectStoreNames.contains(PROJECTS)) req.result.createObjectStore(PROJECTS, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    dbPromise.catch(() => { dbPromise = null; });
  }
  return dbPromise;
};

const run = <T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>, storeName = DRAFTS): Promise<T> =>
  openDB().then((db) => new Promise<T>((resolve, reject) => {
    const t = db.transaction(storeName, mode);
    const req = fn(t.objectStore(storeName));
    t.oncomplete = () => resolve(req.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));

// Blobs already read this session, so a picture isn't fetched again on every save.
const blobCache = new Map<string, Blob>();

// The Blobs behind a document's blob: URLs (ones already revoked are left out).
async function collectMedia(document: MemeDraftDocument): Promise<Record<string, Blob>> {
  const media: Record<string, Blob> = {};
  for (const url of collectBlobUrls(document)) {
    let blob = blobCache.get(url);
    if (!blob) {
      try {
        blob = await (await fetch(url)).blob();
        blobCache.set(url, blob);
      } catch {
        continue; // revoked: the picture is gone
      }
    }
    media[url] = blob;
  }
  return media;
}

// How many drafts before the current one are kept, per mode.
export const RECENT_DRAFTS = 5;
const recentPrefix = (mode: EditorMode) => `recent-${draftId(mode)}-`;

// Saves the mode's draft. `session` (a new session's start, and the saved time of the draft it
// continues, if any) moves the draft it replaces among the recent ones first (keepsPrevious).
export async function saveMemeDraft(state: object, mode: EditorMode = 'full', session?: DraftSession): Promise<void> {
  const document = documentFromState(state);
  const media = await collectMedia(document);
  if (session) {
    const prev = await run<MemeDraft | undefined>('readonly', (s) => s.get(draftId(mode)));
    if (prev && keepsPrevious(prev, session.start, session.continuing ?? null)) {
      await run('readwrite', (s) => s.put({ ...prev, id: `${recentPrefix(mode)}${prev.savedAt}` }));
      const stale = overflowDrafts(await listRecentDrafts(mode), RECENT_DRAFTS);
      if (stale.length) await run('readwrite', (s) => { stale.forEach((id) => s.delete(id)); return s.count(); });
    }
  }
  const draft: MemeDraft = { id: draftId(mode), version: MEME_DRAFT_VERSION, savedAt: Date.now(), document, media };
  await run('readwrite', (s) => s.put(draft));
}

// The mode's drafts before the current one, newest first.
export async function listRecentDrafts(mode: EditorMode = 'full'): Promise<MemeDraft[]> {
  const all = await run<MemeDraft[]>('readonly', (s) => s.getAll() as IDBRequest<MemeDraft[]>);
  return (all || [])
    .filter((d) => d?.document && typeof d.id === 'string' && d.id.startsWith(recentPrefix(mode)) && (d.version ?? 0) <= MEME_DRAFT_VERSION)
    .sort((a, b) => b.savedAt - a.savedAt);
}

// Deletes a recent draft for good (the banner's older drafts' bin). Only a recent one.
export const deleteRecentDraft = (id: string): Promise<undefined> =>
  (id.startsWith('recent-') ? run('readwrite', (s) => s.delete(id)) : Promise.resolve(undefined));

// Brings a recent draft back as the mode's current one (it is being restored), the current one
// taking its place among the recent ones, in one go: a restored session saves only once edited, so
// left without an edit, neither draft is lost.
export async function promoteRecentDraft(id: string, mode: EditorMode = 'full'): Promise<void> {
  const recent = await run<MemeDraft | undefined>('readonly', (s) => s.get(id));
  if (!recent) return;
  const current = await run<MemeDraft | undefined>('readonly', (s) => s.get(draftId(mode)));
  await run('readwrite', (s) => {
    s.delete(id);
    if (current) s.put({ ...current, id: `${recentPrefix(mode)}${current.savedAt}` });
    return s.put({ ...recent, id: draftId(mode) });
  });
}

// The mode's saved draft, or null when there is none, it's from a newer version of the app, or it
// can't be read.
export async function loadMemeDraft(mode: EditorMode = 'full'): Promise<MemeDraft | null> {
  const saved = await run<MemeDraft | undefined>('readonly', (s) => s.get(draftId(mode)));
  if (!saved?.document || (saved.version ?? 0) > MEME_DRAFT_VERSION) return null;
  return saved;
}

// A meme saved on purpose: a project to come back to, or a template to start new memes from.
export type MemeProjectKind = 'project' | 'template';

export interface MemeProject {
  id: string;
  kind: MemeProjectKind;
  name: string;
  version: number;
  savedAt: number;
  // A small JPEG data URL of the meme.
  thumb: string;
  document: MemeDraftDocument;
  media: Record<string, Blob>;
}

export type MemeProjectSummary = Omit<MemeProject, 'document' | 'media'>;

// Saves the editor's meme. One of the same kind and name is replaced (saving again updates it).
export async function saveMemeProject(state: object, { kind, name, thumb }: { kind: MemeProjectKind; name: string; thumb: string }): Promise<MemeProjectSummary> {
  const document = documentFromState(state);
  const media = await collectMedia(document);
  const existing = (await listMemeProjects()).find((p) => p.kind === kind && p.name === name);
  const project: MemeProject = {
    id: existing?.id || `${kind}-${Date.now()}`,
    kind, name, version: MEME_DRAFT_VERSION, savedAt: Date.now(), thumb, document, media,
  };
  await run('readwrite', (s) => s.put(project), PROJECTS);
  const { document: _d, media: _m, ...summary } = project;
  return summary;
}

// Every saved meme (newest first), without their documents.
export async function listMemeProjects(): Promise<MemeProjectSummary[]> {
  const all = await run<MemeProject[]>('readonly', (s) => s.getAll() as IDBRequest<MemeProject[]>, PROJECTS);
  return (all || [])
    .filter((p) => p && (p.version ?? 0) <= MEME_DRAFT_VERSION)
    .map(({ document: _d, media: _m, ...summary }) => summary)
    .sort((a, b) => b.savedAt - a.savedAt);
}

export async function loadMemeProject(id: string): Promise<MemeProject | null> {
  const saved = await run<MemeProject | undefined>('readonly', (s) => s.get(id), PROJECTS);
  if (!saved?.document || (saved.version ?? 0) > MEME_DRAFT_VERSION) return null;
  return saved;
}

export const deleteMemeProject = (id: string): Promise<undefined> => run('readwrite', (s) => s.delete(id), PROJECTS);

// A new name for a saved meme (its contents are left as they are).
export async function renameMemeProject(id: string, name: string): Promise<void> {
  const saved = await run<MemeProject | undefined>('readonly', (s) => s.get(id), PROJECTS);
  if (!saved) return;
  await run('readwrite', (s) => s.put({ ...saved, name }), PROJECTS);
}
