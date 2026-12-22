// Backs up My Studio to one file and restores it, joining the gallery's database (galleryStore) and
// the video editor's (videoDraftStore) through the backup format (model/studioBackup).
import { idbGetAllMemes, idbPutMemes } from './galleryStore';
import { exportSavedVideos, importSavedVideos } from './videoDraftStore';
import { migrateGalleryRecord, type GalleryRecord } from '../model/galleryRecord';
import { backupFileName, packBackup, readBackup } from '../model/studioBackup';

export interface BackupFile {
  blob: Blob;
  fileName: string;
  count: number;
}

// Everything saved on this device, as a backup file.
export async function backUpStudio(now = new Date()): Promise<BackupFile> {
  const gallery = await idbGetAllMemes();
  const { videos, media } = await exportSavedVideos();
  const blob = packBackup({ createdAt: now.toISOString(), gallery, videos, media });
  return { blob, fileName: backupFileName(now), count: gallery.length + videos.length };
}

// A restore that stopped part way: `restored` saves went in before it did (0 when none), and `full`
// says the device ran out of space, rather than storage failing some other way.
export class RestoreError extends Error {
  restored: number;
  full: boolean;

  constructor(restored: number, full: boolean, cause: unknown) {
    super(full ? 'Not enough storage for the backup' : 'The backup could not be stored', { cause });
    this.name = 'RestoreError';
    this.restored = restored;
    this.full = full;
  }
}

// Whether a storage error means the device (or the browser's share of it) is out of space.
export function isStorageFull(e: unknown): boolean {
  const name = (e as { name?: unknown } | null)?.name;
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED';
}

// Puts what's in a backup file back in My Studio (a save with the same id as one here replaces it)
// and says how many saves it restored. The memes go in first, then the videos, each part whole or not
// at all, so restoring the same file again after a failure finishes the job without copies. Throws a
// BackupError for a file that isn't a usable backup, and a RestoreError when storing it fails.
export async function restoreStudio(file: Blob): Promise<number> {
  const backup = await readBackup(file);
  const records = backup.gallery.map(migrateGalleryRecord).filter((r): r is GalleryRecord => r !== null);
  let restored = 0;
  try {
    await idbPutMemes(records);
    restored = records.length;
    restored += await importSavedVideos(backup.videos, backup.media);
  } catch (e) {
    throw new RestoreError(restored, isStorageFull(e), e);
  }
  return restored;
}
