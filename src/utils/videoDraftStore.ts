// The video editor's saved work in IndexedDB, in its own database so the gallery's is untouched.
// DB: meme-creator-video / stores: drafts (the auto-saved draft, id 'current', and the few before it,
// 'recent-<savedAt>'), projects (videos
// saved to My Studio, by id), media (uploaded files by key, shared by the draft and projects).
// Uploaded files only exist as blob: URLs, which die with the page, so their Blobs are stored too.
import type { Clip, VideoProject } from '../model/videoProject';
import { keepsPrevious, staleDrafts } from './draftHistory';
import type { DraftSession } from './draftHistory';

// The project format and its upgrades, loaded when a project is saved or read: they bring the video
// editor's sounds and filters, and Home (which lists, opens and deletes saved videos) needs neither.
const projectModel = () => import('../model/videoProject');

const DB_NAME = 'meme-creator-video';
const DB_VERSION = 2;
const DRAFTS = 'drafts';
const PROJECTS = 'projects';
const MEDIA = 'media';
const DRAFT_ID = 'current';

export const PROJECT_KEYS = ['items', 'duration', 'canvasAspectRatio', 'backgroundColor', 'layoutId', 'layoutSlots', 'gridOverlayUrl', 'watermark', 'videoHeader', 'videoFooter', 'videoFrame'] as const;

// The drafts before the current one ('recent-<savedAt>' in the drafts store; a new session's first
// save moves the draft it replaces there: utils/draftHistory), kept by age as each keeps its clips'
// files: the newest RECENT_VIDEO_DRAFTS always, then others up to RECENT_VIDEO_MAX while they're
// younger than RECENT_VIDEO_DAYS.
export const RECENT_VIDEO_DRAFTS = 2;
export const RECENT_VIDEO_MAX = 5;
export const RECENT_VIDEO_DAYS = 3;
const RECENT_KEEP = { keep: RECENT_VIDEO_DRAFTS, max: RECENT_VIDEO_MAX, maxAgeMs: RECENT_VIDEO_DAYS * 24 * 60 * 60 * 1000 };
const RECENT_PREFIX = 'recent-';

// The saved record. `version` is the project format (absent on drafts saved before versioning).
export interface VideoDraft {
  id: string;
  version?: number;
  savedAt: number;
  project: VideoProject;
  mediaKeys: string[];
}

const isBlobUrl = (u: unknown): u is string => typeof u === 'string' && u.startsWith('blob:');

// The parts of the editor state that make up the project.
export const projectFromState = (state: Partial<VideoProject>): VideoProject =>
  Object.fromEntries(PROJECT_KEYS.filter((k) => state[k] !== undefined).map((k) => [k, state[k]])) as unknown as VideoProject;

// A clip's fields holding files: its source, generated thumbnail, the picture before Cut out or
// Face swap, and a photo's subject for background blur.
const FILE_KEYS = ['url', 'thumbnailUrl', 'originalUrl', 'faceSwapOf', 'subjectUrl'] as const;
// Fields naming one of those files (the picture a subject was cut from).
const REF_KEYS = ['subjectOf'] as const;

// blob: URLs the project depends on.
export const collectBlobUrls = (items: Clip[]): string[] => {
  const urls = new Set<string>();
  for (const item of items) {
    for (const key of FILE_KEYS) {
      const u = (item as unknown as Record<string, unknown>)[key];
      if (isBlobUrl(u)) urls.add(u);
    }
  }
  return [...urls];
};

// Rebuild a project from a saved draft: stored Blobs get fresh URLs; clips whose file is missing are dropped.
export const restoreProject = (draft: Pick<VideoDraft, 'project'>, media: Record<string, Blob | undefined>, makeUrl: (blob: Blob) => string): VideoProject => {
  const fresh = new Map<string, string>();
  for (const [key, blob] of Object.entries(media)) if (blob) fresh.set(key, makeUrl(blob));
  const fix = <T>(u: T): T | string | null => (isBlobUrl(u) ? fresh.get(u) ?? null : u);
  const items = (draft.project.items || [])
    .map((i) => {
      const fixed: Record<string, unknown> = { ...i };
      for (const key of [...FILE_KEYS, ...REF_KEYS]) if (key in i) fixed[key] = fix((i as unknown as Record<string, unknown>)[key]);
      return fixed as unknown as Clip;
    })
    .filter((i) => i.type === 'text' || ('url' in i && i.url));
  return { ...draft.project, items };
};

let dbPromise: Promise<IDBDatabase> | null = null;
const openDB = (): Promise<IDBDatabase> => {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('IndexedDB unavailable'));
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DRAFTS)) db.createObjectStore(DRAFTS, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(MEDIA)) db.createObjectStore(MEDIA);
        // Version 2: videos saved to My Studio.
        if (!db.objectStoreNames.contains(PROJECTS)) db.createObjectStore(PROJECTS, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    dbPromise.catch(() => { dbPromise = null; });
  }
  return dbPromise;
};

const run = <T>(storeName: string, mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> =>
  openDB().then((db) => new Promise<T | undefined>((resolve, reject) => {
    const t = db.transaction(storeName, mode);
    const req = fn(t.objectStore(storeName));
    t.oncomplete = () => resolve(req ? req.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));

// Media keys already written this session, so a big video is stored once rather than on every save.
const storedMedia = new Set<string>();

// Stores the files behind a project's blob: URLs (once per session) and returns the keys it has.
// A link that can't be read any more is skipped, so one broken clip never stops the rest saving.
async function storeMedia(project: VideoProject): Promise<string[]> {
  const urls = collectBlobUrls(project.items || []);
  const kept: string[] = [];
  for (const url of urls) {
    if (!storedMedia.has(url)) {
      try {
        const blob = await (await fetch(url)).blob();
        await run(MEDIA, 'readwrite', (s) => s.put(blob, url));
        storedMedia.add(url);
      } catch (e) {
        console.warn('[video draft] a clip could not be stored', e);
        continue;
      }
    }
    kept.push(url);
  }
  return kept;
}

// Every write to this database goes through one queue, one at a time. Saves can overlap (the
// auto-save runs every 700ms and storing a big clip takes longer), and an earlier save's clean-up
// (dropUnusedMedia) would otherwise delete a file a later save had just stored but not yet listed.
let queue: Promise<unknown> = Promise.resolve();
export function serially<T>(task: () => Promise<T>): Promise<T> {
  const next = queue.then(task, task);
  queue = next.catch(() => {});
  return next;
}

// Files neither the draft nor any saved video uses any more.
export const unusedMedia = (keys: IDBValidKey[], inUse: (string[] | undefined)[]): string[] => {
  const used = new Set(inUse.flatMap((k) => k || []));
  return keys.filter((k): k is string => typeof k === 'string' && !used.has(k));
};

async function dropUnusedMedia(): Promise<void> {
  // The current draft, the recent ones and every saved video keep their files.
  const drafts = (await run<VideoDraft[]>(DRAFTS, 'readonly', (s) => s.getAll())) || [];
  const saved = (await run<SavedVideo[]>(PROJECTS, 'readonly', (s) => s.getAll())) || [];
  const keys = (await run<IDBValidKey[]>(MEDIA, 'readonly', (s) => s.getAllKeys())) || [];
  const stale = unusedMedia(keys, [...drafts.map((d) => d.mediaKeys), ...saved.map((v) => v.mediaKeys)]);
  if (stale.length) await run(MEDIA, 'readwrite', (s) => { stale.forEach((k) => { s.delete(k); storedMedia.delete(k); }); });
}

// Saves the draft. `session` (a new session's start, and the draft it continues) keeps the draft it
// replaces among the recent ones first.
export const saveVideoDraft = (state: Partial<VideoProject>, session?: DraftSession): Promise<void> =>
  serially(() => writeVideoDraft(state, session));

async function writeVideoDraft(state: Partial<VideoProject>, session?: DraftSession): Promise<void> {
  const project = projectFromState(state);
  const urls = await storeMedia(project);
  if (session) {
    const prev = await run<VideoDraft | undefined>(DRAFTS, 'readonly', (s) => s.get(DRAFT_ID));
    if (prev?.project?.items?.length && keepsPrevious(prev, session.start, session.continuing ?? null)) {
      await run(DRAFTS, 'readwrite', (s) => s.put({ ...prev, id: `${RECENT_PREFIX}${prev.savedAt}` }));
      const stale = staleDrafts(await recentRecords(), RECENT_KEEP);
      if (stale.length) await run(DRAFTS, 'readwrite', (s) => { stale.forEach((id) => s.delete(id)); return s.count(); });
    }
  }
  const { VIDEO_PROJECT_VERSION } = await projectModel();
  const draft: VideoDraft = { id: DRAFT_ID, version: VIDEO_PROJECT_VERSION, savedAt: Date.now(), project, mediaKeys: urls };
  await run(DRAFTS, 'readwrite', (s) => s.put(draft));
  await dropUnusedMedia();
}

const recentRecords = async (): Promise<VideoDraft[]> =>
  ((await run<VideoDraft[]>(DRAFTS, 'readonly', (s) => s.getAll())) || []).filter((d) => typeof d?.id === 'string' && d.id.startsWith(RECENT_PREFIX));

// The drafts before the current one, newest first (what each was and when; load one by its id).
export async function listRecentVideoDrafts(): Promise<{ id: string; savedAt: number; clips: number }[]> {
  return (await recentRecords())
    .filter((d) => d.project?.items?.length)
    .sort((a, b) => b.savedAt - a.savedAt)
    .map((d) => ({ id: d.id, savedAt: d.savedAt, clips: d.project.items.length }));
}

// Deletes a recent draft for good (the banner's older drafts' bin), and the files only it used.
export const deleteRecentVideoDraft = (id: string): Promise<unknown> => serially(async () => {
  if (!id.startsWith(RECENT_PREFIX)) return;
  await run(DRAFTS, 'readwrite', (s) => s.delete(id));
  await dropUnusedMedia();
});

// Brings a recent draft back as the current one (it is being restored), the current one taking its
// place among the recent ones, in one go: a restored session saves only once edited, so left without
// an edit, neither draft is lost.
export const promoteRecentVideoDraft = (id: string): Promise<unknown> => serially(async () => {
  const recent = await run<VideoDraft>(DRAFTS, 'readonly', (s) => s.get(id));
  if (!recent) return;
  const current = await run<VideoDraft>(DRAFTS, 'readonly', (s) => s.get(DRAFT_ID));
  await run(DRAFTS, 'readwrite', (s) => {
    s.delete(id);
    if (current?.project?.items?.length) s.put({ ...current, id: `${RECENT_PREFIX}${current.savedAt}` });
    return s.put({ ...recent, id: DRAFT_ID });
  });
});

// The saved draft (or, by `id`, a recent one), its project upgraded to the current version, and its
// files; null when there is none, it's empty, or it can't be read.
export async function loadVideoDraft(id: string = DRAFT_ID): Promise<{ draft: VideoDraft; media: Record<string, Blob | undefined> } | null> {
  const saved = await run<VideoDraft>(DRAFTS, 'readonly', (s) => s.get(id));
  const { VIDEO_PROJECT_VERSION, migrateVideoProject } = await projectModel();
  const project = saved ? migrateVideoProject(saved.project, saved.version ?? 0) : null;
  if (!saved || !project?.items.length) return null;
  const media: Record<string, Blob | undefined> = {};
  for (const key of saved.mediaKeys || []) media[key] = await run<Blob>(MEDIA, 'readonly', (s) => s.get(key));
  return { draft: { ...saved, version: VIDEO_PROJECT_VERSION, project }, media };
}

// A video saved to My Studio: the editable project, a still for its card, and the last exported file
// when it was saved from an export (so My Studio can play, share and download it).
export interface SavedVideo {
  id: string;
  version?: number;
  name: string;
  savedAt: number;
  durationMs: number;
  thumbnail: string;
  project: VideoProject;
  mediaKeys: string[];
  exportBlob?: Blob | null;
}

// What My Studio lists (no project or file bytes).
export interface SavedVideoMeta {
  id: string;
  name: string;
  savedAt: number;
  durationMs: number;
  thumbnail: string;
  exportType: string | null;
}

export const savedVideoMeta = (v: SavedVideo): SavedVideoMeta => ({
  id: v.id,
  name: v.name,
  savedAt: v.savedAt,
  durationMs: v.durationMs,
  thumbnail: v.thumbnail,
  exportType: v.exportBlob?.type || null,
});

// A name for a video: its first line of text, else its first clip's name.
export const videoName = (items: Clip[]): string => {
  const text = items.find((i) => i.type === 'text' && 'text' in i && String(i.text || '').trim());
  const raw = text && 'text' in text ? String(text.text) : items.find((i) => i.name)?.name;
  const name = String(raw || '').replace(/\s+/g, ' ').trim();
  return name ? (name.length > 40 ? `${name.slice(0, 39)}…` : name) : 'My video';
};

// Saves (or, with the id of one saved before, replaces) a video in My Studio. Keeps the previous
// exported file when this save has none.
export const saveVideoToStudio = (
  state: Partial<VideoProject>,
  meta: { id?: string | null; thumbnail: string; durationMs: number; exportBlob?: Blob | null },
): Promise<SavedVideoMeta> => serially(() => writeVideoToStudio(state, meta));

async function writeVideoToStudio(
  state: Partial<VideoProject>,
  { id, thumbnail, durationMs, exportBlob }: { id?: string | null; thumbnail: string; durationMs: number; exportBlob?: Blob | null },
): Promise<SavedVideoMeta> {
  const project = projectFromState(state);
  const mediaKeys = await storeMedia(project);
  const videoId = id || `video-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const before = id ? await run<SavedVideo>(PROJECTS, 'readonly', (s) => s.get(videoId)) : undefined;
  const { VIDEO_PROJECT_VERSION } = await projectModel();
  const record: SavedVideo = {
    id: videoId,
    version: VIDEO_PROJECT_VERSION,
    name: videoName(project.items || []),
    savedAt: Date.now(),
    durationMs,
    thumbnail,
    project,
    mediaKeys,
    exportBlob: exportBlob ?? before?.exportBlob ?? null,
  };
  await run(PROJECTS, 'readwrite', (s) => s.put(record));
  await dropUnusedMedia();
  return savedVideoMeta(record);
}

export async function listSavedVideos(): Promise<SavedVideoMeta[]> {
  const all = (await run<SavedVideo[]>(PROJECTS, 'readonly', (s) => s.getAll())) || [];
  return all.map(savedVideoMeta).sort((a, b) => b.savedAt - a.savedAt);
}

// A saved video's project (upgraded to the current version) with its files, ready for restoreProject.
export async function loadSavedVideo(id: string): Promise<{ video: SavedVideo; media: Record<string, Blob | undefined> } | null> {
  const saved = await run<SavedVideo>(PROJECTS, 'readonly', (s) => s.get(id));
  const { VIDEO_PROJECT_VERSION, migrateVideoProject } = await projectModel();
  const project = saved ? migrateVideoProject(saved.project, saved.version ?? 0) : null;
  if (!saved || !project) return null;
  const media: Record<string, Blob | undefined> = {};
  for (const key of saved.mediaKeys || []) media[key] = await run<Blob>(MEDIA, 'readonly', (s) => s.get(key));
  return { video: { ...saved, version: VIDEO_PROJECT_VERSION, project }, media };
}

export async function getSavedVideoFile(id: string): Promise<Blob | null> {
  const saved = await run<SavedVideo>(PROJECTS, 'readonly', (s) => s.get(id));
  return saved?.exportBlob || null;
}

// Every saved video with the uploaded files they use, for a backup (model/studioBackup).
export async function exportSavedVideos(): Promise<{ videos: SavedVideo[]; media: { key: string; blob: Blob }[] }> {
  const videos = (await run<SavedVideo[]>(PROJECTS, 'readonly', (s) => s.getAll())) || [];
  const media: { key: string; blob: Blob }[] = [];
  const keys = new Set(videos.flatMap((v) => v.mediaKeys || []));
  for (const key of keys) {
    const blob = await run<Blob>(MEDIA, 'readonly', (s) => s.get(key));
    if (blob) media.push({ key, blob });
  }
  return { videos, media };
}

// Puts videos from a backup back in My Studio. A video with the same id as one already here
// replaces it. The videos and their files go in one transaction: all of them, or none (when the
// device runs out of space, say), so no project points at a missing file and none is left half in.
export const importSavedVideos = (videos: SavedVideo[], media: { key: string; blob: Blob }[]): Promise<number> =>
  serially(() => writeImportedVideos(videos, media));

async function writeImportedVideos(videos: SavedVideo[], media: { key: string; blob: Blob }[]): Promise<number> {
  const kept = videos.filter((video) => video?.id && video.project);
  if (!kept.length) return 0;
  // Only the files those videos use: any other would be dropped straight after, and takes room.
  const used = new Set(kept.flatMap((video) => video.mediaKeys || []));
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const t = db.transaction([MEDIA, PROJECTS], 'readwrite');
    t.oncomplete = () => resolve();
    t.onabort = () => reject(t.error ?? new DOMException('The write was cancelled', 'AbortError'));
    try {
      const files = t.objectStore(MEDIA);
      for (const { key, blob } of media) if (used.has(key)) files.put(blob, key);
      const projects = t.objectStore(PROJECTS);
      for (const video of kept) projects.put({ ...video, mediaKeys: video.mediaKeys || [] });
    } catch (e) {
      reject(e);
      t.abort();
    }
  });
  await dropUnusedMedia();
  return kept.length;
}

export const deleteSavedVideo = (id: string): Promise<void> => serially(async () => {
  await run(PROJECTS, 'readwrite', (s) => { s.delete(id); });
  await dropUnusedMedia();
});
