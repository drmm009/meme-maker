import { dataURLToBlob } from './galleryStore';
import { announce } from './announce';
import { isNativeApp, saveNative } from './nativeFiles';

// An iPhone or iPad puts a download in Files, out of sight; its share sheet has Save Image, into Photos. (An iPad calls
// itself a Mac.) Everywhere else a download is a download, though many browsers there can share files too.
const savesByShareSheet = () => typeof navigator !== 'undefined'
  && (/iP(hone|ad|od)/.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

// Saves a picture or clip: `dataUrl` is a Blob, a data: URL or any other URL. Whether it was saved: not if the share
// sheet was closed, or it failed (which it says).
export const downloadImageHelper = async (dataUrl: Blob | string, filename = 'meme.png'): Promise<boolean> => {
  try {
    let blob: Blob;
    if (typeof Blob !== 'undefined' && dataUrl instanceof Blob) {
      blob = dataUrl;
    } else if (typeof dataUrl === 'string' && dataUrl.startsWith('data:')) {
      blob = dataURLToBlob(dataUrl);
    } else {
      const response = await fetch(dataUrl as string);
      blob = await response.blob();
    }
    if (isNativeApp()) {
      await saveNative(blob, filename);
      return true;
    }

    const file = new File([blob], filename, { type: blob.type || 'image/png' });
    if (savesByShareSheet() && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: 'MemeLime',
          text: 'Made with MemeLime'
        });
        return true;
      } catch (err) {
        // Closing the share sheet is a change of mind, not a request to download.
        if ((err as Error | null)?.name === 'AbortError') return false;
      }
    }

    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => {
      URL.revokeObjectURL(blobUrl);
    }, 60000);
    window.addEventListener('pagehide', () => URL.revokeObjectURL(blobUrl), { once: true });
    return true;
  } catch (error) {
    console.error('Download helper error:', error);
    announce("Couldn't download that. Please try again.");
    return false;
  }
};

