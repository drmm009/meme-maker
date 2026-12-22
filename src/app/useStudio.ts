// My Studio's saves: memes, stickers and GIFs in IndexedDB (utils/galleryStore; their bytes stay
// there, a small summary of each is kept here), and videos in the video editor's own database
// (utils/videoDraftStore). Also their cloud backup while signed in (services/backend/studioSync).
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createThumbnail, dataURLToBlob, idbDeleteMeme, idbGetAllMemes, idbGetMeme, idbPutMeme, repairStickerThumbnails, toMetadata,
} from '../utils/galleryStore';
import { galleryRecord, type GalleryRecord, type SavableMeme } from '../model/galleryRecord';
import { deleteSavedVideo, listSavedVideos, type SavedVideoMeta } from '../utils/videoDraftStore';
import { keepSaves } from '../utils/keepSaves';
import { useLocalProfile } from '../utils/localProfile';
import {
  getSyncStatus, noteStudioDeleted, onStudioPulled, requestStudioSync, resetStudioSync, syncStudio,
} from '../services/backend/studioSync';
import { requestFavoritesSync, resetFavoritesSync, syncFavorites } from '../services/backend/favoritesSync';
import { onFavoritesEdited } from '../utils/favorites';

export type SavedMeme = ReturnType<typeof toMetadata>;
// What a maker hands over to save: the meme, its picture as a data: URL, and its name.
export type NewMeme = SavableMeme & { id?: string; name?: string; createdAt?: string; imageUrl?: string; kind?: GalleryRecord['kind'] };

// Full-size pictures opened from My Studio, as object URLs, at most this many kept.
const FULL_IMAGES_KEPT = 40;
// The legacy gallery (full data: URLs in localStorage), moved to IndexedDB once.
const LEGACY_KEY = 'meme_creator_saved';
const LEGACY_LIMIT = 100;

const newId = () => `meme-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const revoke = (url: string | undefined) => {
  if (!url) return;
  try { URL.revokeObjectURL(url); } catch { /* already gone */ }
};

// A saved record from a meme: its thumbnail made, its picture as a Blob.
async function recordOf(meme: NewMeme, meta: { id: string; name: string; createdAt: string }): Promise<GalleryRecord> {
  const imageUrl = meme.imageUrl || '';
  const isData = imageUrl.startsWith('data:image');
  const thumbnailUrl = isData ? await createThumbnail(imageUrl, 320, meme.kind === 'sticker' ? 'image/png' : 'image/jpeg') : imageUrl;
  return galleryRecord(meme, { ...meta, thumbnailUrl, imageBlob: isData ? dataURLToBlob(imageUrl) : null });
}

// Moves the legacy gallery into IndexedDB, then frees its key. The summaries of what moved.
async function migrateLegacyGallery(): Promise<SavedMeme[]> {
  const migrated: SavedMeme[] = [];
  try {
    const stored = localStorage.getItem(LEGACY_KEY);
    const legacy = stored ? JSON.parse(stored) : [];
    if (Array.isArray(legacy)) {
      for (const m of legacy.slice(0, LEGACY_LIMIT)) {
        try {
          const record = await recordOf(
            { ...m, imageUrl: m.imageUrl || m.thumbnailUrl || '' },
            { id: m.id || newId(), name: m.name || 'My Meme', createdAt: m.createdAt || new Date().toISOString() },
          );
          await idbPutMeme(record);
          migrated.push(toMetadata(record));
        } catch { /* skip a corrupt entry */ }
      }
    }
  } catch { /* unreadable: nothing to move */ }
  try { localStorage.removeItem(LEGACY_KEY); } catch { /* storage blocked */ }
  return migrated;
}

// `name`, or `name (2)`… when My Studio already has one by that name.
export function uniqueName(name: string, taken: readonly string[]): string {
  const names = new Set(taken.map((n) => n.toLowerCase()));
  if (!names.has(name.toLowerCase())) return name;
  let n = 1;
  while (names.has(`${name} (${n})`.toLowerCase())) n++;
  return `${name} (${n})`;
}

export function useStudio() {
  const [savedMemes, setSavedMemes] = useState<SavedMeme[]>([]);
  // The list as it is now, for code that runs after an await (saveMeme's names).
  const memesNow = useRef(savedMemes);
  memesNow.current = savedMemes;
  const [savedVideos, setSavedVideos] = useState<SavedVideoMeta[]>([]);
  const [galleryReady, setGalleryReady] = useState(false);
  const fullImages = useRef(new Map<string, string>());
  const signedIn = useLocalProfile()?.account === true;

  // List everything saved again (after a backup is restored, or saves arrive from the account).
  const reloadStudio = useCallback(() => {
    idbGetAllMemes().then((records) => setSavedMemes(records.map(toMetadata))).catch(() => {});
    listSavedVideos().then(setSavedVideos).catch(() => {});
  }, []);

  // The saves on this device: memes (moving a legacy gallery in once), then videos.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const records = await idbGetAllMemes();
        if (records.length > 0) {
          if (cancelled) return;
          setSavedMemes(records.map(toMetadata));
          // Stickers saved with a JPEG thumbnail (black where see-through) get a PNG one, once.
          repairStickerThumbnails(records).then((fixed) => {
            if (cancelled || !fixed.length) return;
            const byId = new Map(fixed.map((r) => [r.id, r.thumbnailUrl]));
            setSavedMemes((list) => list.map((m) => (byId.has(m.id) ? { ...m, thumbnailUrl: byId.get(m.id)!, imageUrl: byId.get(m.id)! } : m)));
          }).catch(() => {});
        } else {
          const migrated = await migrateLegacyGallery();
          if (!cancelled && migrated.length) setSavedMemes(migrated);
        }
      } catch (e) {
        console.error('Failed to load gallery from IndexedDB', e);
      } finally {
        if (!cancelled) setGalleryReady(true);
      }
    })();
    listSavedVideos().then((list) => { if (!cancelled) setSavedVideos(list); }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Cloud backup: while signed in, memes, stickers and GIFs (and starred templates, favoritesSync)
  // sync with the account: now, when the app comes back to the screen or online (at most once a
  // minute), and after each save or delete. Saves that arrive from the account are listed again.
  // Signing out forgets the account's state; saves here stay.
  useEffect(() => {
    if (!signedIn) {
      resetStudioSync();
      resetFavoritesSync();
      return undefined;
    }
    syncStudio().catch(() => {});
    syncFavorites().catch(() => {});
    const offStars = onFavoritesEdited(() => requestFavoritesSync());
    const offPulled = onStudioPulled(reloadStudio);
    const nudge = () => {
      if (document.visibilityState !== 'visible') return;
      const last = getSyncStatus().lastSynced;
      if (!last || Date.now() - last > 60000) {
        requestStudioSync(0);
        requestFavoritesSync(0);
      }
    };
    window.addEventListener('online', nudge);
    document.addEventListener('visibilitychange', nudge);
    return () => {
      offPulled();
      offStars();
      window.removeEventListener('online', nudge);
      document.removeEventListener('visibilitychange', nudge);
    };
  }, [signedIn, reloadStudio]);

  // Full-size pictures' object URLs go when the page does (mobile Safari keeps them otherwise).
  useEffect(() => {
    const cache = fullImages.current;
    const freeAll = () => {
      cache.forEach(revoke);
      cache.clear();
    };
    window.addEventListener('pagehide', freeAll);
    return () => {
      window.removeEventListener('pagehide', freeAll);
      freeAll();
    };
  }, []);

  // Saves a meme, sticker or GIF. Resolves true once it is stored, or false when it couldn't be
  // (storage full or blocked), so the maker can say so instead of celebrating.
  const saveMeme = useCallback(async (meme: NewMeme): Promise<boolean> => {
    const name = uniqueName((meme.name || 'My Meme').trim(), memesNow.current.map((m) => m.name || ''));
    const id = meme.id || `meme-${Date.now()}`;
    let record: GalleryRecord;
    try {
      record = await recordOf(meme, { id, name, createdAt: meme.createdAt || new Date().toISOString() });
      await idbPutMeme(record);
    } catch (e) {
      console.error('Failed to save to My Studio', e);
      return false;
    }
    setSavedMemes((list) => [toMetadata(record), ...list.filter((m) => m.id !== id)]);
    requestStudioSync();
    keepSaves('meme', signedIn);
    return true;
  }, [signedIn]);

  const deleteMeme = useCallback((id: string) => {
    setSavedMemes((list) => list.filter((m) => m.id !== id));
    revoke(fullImages.current.get(id));
    fullImages.current.delete(id);
    noteStudioDeleted(id);
    idbDeleteMeme(id).catch((e) => console.error('Failed to delete meme from IndexedDB', e));
    requestStudioSync();
  }, []);

  // A save's full-size picture (an object URL, kept for the next time), else its thumbnail.
  const fullImageOf = useCallback(async (meme: { id: string; thumbnailUrl?: string; imageUrl?: string } | null | undefined): Promise<string> => {
    if (!meme) return '';
    const cache = fullImages.current;
    const kept = cache.get(meme.id);
    if (kept) return kept;
    try {
      const record = await idbGetMeme(meme.id);
      if (record?.imageBlob) {
        if (cache.size >= FULL_IMAGES_KEPT) {
          const oldest = cache.keys().next().value as string;
          revoke(cache.get(oldest));
          cache.delete(oldest);
        }
        const url = URL.createObjectURL(record.imageBlob);
        cache.set(meme.id, url);
        return url;
      }
    } catch (e) {
      console.error('Failed to resolve full meme image', e);
    }
    return meme.thumbnailUrl || meme.imageUrl || '';
  }, []);

  const addVideo = useCallback((meta: SavedVideoMeta) => {
    setSavedVideos((list) => [meta, ...list.filter((v) => v.id !== meta.id)]);
    keepSaves('video');
  }, []);

  const deleteVideo = useCallback((id: string) => {
    setSavedVideos((list) => list.filter((v) => v.id !== id));
    deleteSavedVideo(id).catch((e) => console.error('Failed to delete video', e));
  }, []);

  return {
    savedMemes, savedVideos, galleryReady, savedCount: savedMemes.length + savedVideos.length,
    reloadStudio, saveMeme, deleteMeme, fullImageOf, addVideo, deleteVideo,
  };
}
