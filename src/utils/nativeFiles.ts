// Saving and sharing files in the Android app. Its web view can do neither as a browser does (a link's
// `download` does nothing there and there is no navigator.share), so both go through Capacitor's own
// plugins, loaded only in the app: Download writes into the phone's Documents/MemeLime folder, and
// Share hands a temporary copy to Android's share sheet.
import { announce } from './announce';

export const isNativeApp = (): boolean =>
  typeof window !== 'undefined' && Boolean((window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());

export const SAVE_FOLDER = 'MemeLime';
// Files cross to Android as base64 text, a piece at a time so a long video fits in memory. A multiple
// of 3 bytes, so the pieces join into one valid file.
const CHUNK = 3 * 512 * 1024;

const base64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

// A name Android's file system takes.
const safeName = (name: string) => [...name].map((c) => (c < ' ' || '\\/:*?"<>|'.includes(c) ? '-' : c)).join('').slice(-120) || 'meme';

async function write(blob: Blob, path: string, where: 'Documents' | 'Cache'): Promise<string> {
  const { Filesystem, Directory } = await import('@capacitor/filesystem');
  const directory = Directory[where];
  const { uri } = await Filesystem.writeFile({ path, directory, recursive: true, data: await base64(blob.slice(0, CHUNK)) });
  try {
    for (let at = CHUNK; at < blob.size; at += CHUNK) {
      await Filesystem.appendFile({ path, directory, data: await base64(blob.slice(at, at + CHUNK)) });
    }
  } catch (e) {
    // Never leave half a file behind (a full phone).
    await Filesystem.deleteFile({ path, directory }).catch(() => {});
    throw e;
  }
  return uri;
}

// A name in the folder that isn't taken: "meme.png", "meme (2).png"…
async function freePath(name: string): Promise<string> {
  const { Filesystem, Directory } = await import('@capacitor/filesystem');
  const { files } = await Filesystem.readdir({ path: SAVE_FOLDER, directory: Directory.Documents }).catch(() => ({ files: [] }));
  const taken = new Set(files.map((f) => f.name));
  const dot = name.lastIndexOf('.');
  const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
  let free = name;
  for (let n = 2; taken.has(free); n++) free = `${stem} (${n})${ext}`;
  return `${SAVE_FOLDER}/${free}`;
}

// 'shared', or 'cancelled' when the sheet is closed. Throws when the file can't be shared.
export async function shareNative(file: File, title?: string): Promise<'shared' | 'cancelled'> {
  const { Filesystem, Directory } = await import('@capacitor/filesystem');
  const { Share } = await import('@capacitor/share');
  // The last shared copy has been handed over by now.
  await Filesystem.rmdir({ path: 'share', directory: Directory.Cache, recursive: true }).catch(() => {});
  const uri = await write(file, `share/${safeName(file.name)}`, 'Cache');
  try {
    await Share.share({ title, files: [uri] });
    return 'shared';
  } catch (e) {
    if (/cancel/i.test((e as Error)?.message || '')) return 'cancelled';
    throw e;
  }
}

// Saves into Documents/MemeLime and says so. A phone that won't allow it gets the share sheet, where
// the file can go to Photos, Drive or a chat.
export async function saveNative(blob: Blob, name: string): Promise<void> {
  try {
    await write(blob, await freePath(safeName(name)), 'Documents');
    announce(`Saved to Documents/${SAVE_FOLDER}`);
  } catch (e) {
    console.warn('[save] sharing it instead', e);
    try {
      await shareNative(new File([blob], name, { type: blob.type }));
    } catch (err) {
      console.error('[save]', err);
      announce("Couldn't save the file. Check your phone's free space and try again.");
    }
  }
}

// Gives the app's web view the browser's way of sharing files, so every Share button works there.
export function installNativeShare(nav: Navigator = navigator): void {
  if (!isNativeApp()) return;
  const set = (name: 'canShare' | 'share', value: unknown) => Object.defineProperty(nav, name, { configurable: true, value });
  set('canShare', (data?: ShareData) => data?.files?.length === 1);
  set('share', async (data?: ShareData) => {
    const file = data?.files?.[0];
    if (!file) throw new TypeError('Only files can be shared');
    if ((await shareNative(file, data?.title)) === 'cancelled') throw new DOMException('Share cancelled', 'AbortError');
  });
}
