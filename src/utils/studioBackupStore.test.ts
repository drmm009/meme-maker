// restoreStudio with the two databases stubbed: what it hands each one, and what it says when a
// part couldn't be stored (each part goes in whole or not at all, so it can say how many did).
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GalleryRecord } from '../model/galleryRecord';
import type { StudioBackup } from '../model/studioBackup';

const putMemes = vi.fn<(records: GalleryRecord[]) => Promise<void>>();
const importVideos = vi.fn<(videos: unknown[], media: unknown[]) => Promise<number>>();
let backup: StudioBackup;

vi.mock('./galleryStore', () => ({ idbGetAllMemes: vi.fn(), idbPutMemes: (r: GalleryRecord[]) => putMemes(r) }));
vi.mock('./videoDraftStore', () => ({ exportSavedVideos: vi.fn(), importSavedVideos: (v: unknown[], m: unknown[]) => importVideos(v, m) }));
vi.mock('../model/studioBackup', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../model/studioBackup')>()),
  readBackup: async () => backup,
}));

let restoreStudio: typeof import('./studioBackupStore').restoreStudio;
let RestoreError: typeof import('./studioBackupStore').RestoreError;

beforeAll(async () => {
  vi.resetModules();
  ({ restoreStudio, RestoreError } = await import('./studioBackupStore'));
});

const meme = (id: string) => ({ id, name: id, createdAt: '2026-12-01T00:00:00.000Z', thumbnailUrl: '', imageBlob: null }) as unknown as GalleryRecord;
const quota = () => new DOMException('The quota has been exceeded.', 'QuotaExceededError');
const file = new Blob(['backup']);

beforeEach(() => {
  putMemes.mockReset().mockResolvedValue(undefined);
  importVideos.mockReset().mockResolvedValue(1);
  backup = { createdAt: '2026-12-01T00:00:00.000Z', gallery: [meme('a'), meme('b')], videos: [{ id: 'v' } as never], media: [] };
});

describe('restoreStudio', () => {
  it('stores every meme in one write, then the videos, and counts them all', async () => {
    await expect(restoreStudio(file)).resolves.toBe(3);
    expect(putMemes).toHaveBeenCalledTimes(1);
    expect(putMemes.mock.calls[0][0].map((r) => r.id)).toEqual(['a', 'b']);
    expect(importVideos).toHaveBeenCalledTimes(1);
  });

  it('leaves out a record the app cannot read', async () => {
    backup.gallery = [meme('a'), null as never, { name: 'no id' } as never];
    await restoreStudio(file);
    expect(putMemes.mock.calls[0][0].map((r) => r.id)).toEqual(['a']);
  });

  it('says the device is full when the memes do not fit, with nothing restored', async () => {
    putMemes.mockRejectedValue(quota());
    const error = await restoreStudio(file).catch((e) => e);
    expect(error).toBeInstanceOf(RestoreError);
    expect(error).toMatchObject({ restored: 0, full: true });
    expect(importVideos).not.toHaveBeenCalled();
  });

  it('counts the memes that went in when the videos do not fit', async () => {
    importVideos.mockRejectedValue(quota());
    const error = await restoreStudio(file).catch((e) => e);
    expect(error).toBeInstanceOf(RestoreError);
    expect(error).toMatchObject({ restored: 2, full: true });
  });

  it('tells a storage failure that is not a full device apart', async () => {
    importVideos.mockRejectedValue(new DOMException('Something broke', 'UnknownError'));
    await expect(restoreStudio(file)).rejects.toMatchObject({ restored: 2, full: false });
  });
});
