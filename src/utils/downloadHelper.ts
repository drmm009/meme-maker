import { dataURLToBlob } from './galleryStore';
import { announce } from './announce';
import { isNativeApp, saveNative } from './nativeFiles';

// Saves a picture: `dataUrl` is a Blob, a data: URL or any other URL.
export const downloadImageHelper = async (dataUrl: Blob | string, filename = 'meme.png'): Promise<void> => {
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
      return;
    }

    // 1. Mobile Native Web Share API (iOS Safari / Android Chrome)
    const file = new File([blob], filename, { type: blob.type || 'image/png' });
    if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: 'MemeLime',
          text: 'Made with MemeLime'
        });
        return;
      } catch (err) {
        // Closing the share sheet is a change of mind, not a request to download.
        if ((err as Error | null)?.name === 'AbortError') return;
      }
    }

    // 2. Desktop / Mobile Blob Anchor Download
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
  } catch (error) {
    console.error('Download helper error:', error);
    announce("Couldn't download that. Please try again.");
  }
};

