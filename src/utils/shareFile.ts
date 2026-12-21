// Share an exported file through the system share sheet (WhatsApp, Instagram…) or save it.
import { isNativeApp, saveNative } from './nativeFiles';

// The parts of `navigator` used here (tests pass their own).
type ShareNavigator = Partial<Pick<Navigator, 'canShare' | 'share'>>;

const browserNavigator = (): ShareNavigator | null => (typeof navigator !== 'undefined' ? navigator : null);

export const canShareFile = (file: File, nav: ShareNavigator | null = browserNavigator()): boolean =>
  Boolean(nav?.canShare && nav.share && nav.canShare({ files: [file] }));

// 'shared', 'cancelled' (the user closed the sheet) or 'unsupported'.
export async function shareFile(file: File, { title }: { title?: string } = {}, nav: ShareNavigator | null = browserNavigator()): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!nav?.share || !canShareFile(file, nav)) return 'unsupported';
  try {
    await nav.share({ files: [file], title });
    return 'shared';
  } catch (e) {
    if ((e as Error | null)?.name === 'AbortError') return 'cancelled';
    throw e;
  }
}

// Saves a file: the browser's downloads, or the phone's Documents in the Android app.
export function downloadBlob(blob: Blob, fileName: string): void {
  if (isNativeApp()) {
    void saveNative(blob, fileName);
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
