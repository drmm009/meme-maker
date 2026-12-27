// The editor's and the makers' way of taking a picture from the device: a file input's image as a
// data: URL (it outlives the page, so drafts and saved memes keep it). Photo layers, the main photo,
// the social cards' photos and the makers' all come through here.
import { blobToDataURL } from '../../utils/galleryStore';
import type { CardImage, ImageSize } from '../../model/memeDocument';

export interface FileInputEvent {
  target: { files?: FileList | null; value: string };
}

/** Said when a picked photo can't be shown here: a broken file, or a kind the browser doesn't know (in most, an iPhone's HEIC). */
export const UNOPENED_PHOTO = 'That photo can’t be opened here. Try a JPG or PNG.';

// The picked image, or null when nothing (or not an image) was picked. The input is cleared, so
// picking the same file again still counts as a change.
export async function readImageFile(e: FileInputEvent): Promise<string | null> {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file || !file.type.startsWith('image/')) return null;
  return blobToDataURL(file);
}

// A picture's size in pixels once it has decoded, or null if it can't be.
export function measureImage(url: string): Promise<ImageSize | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth && img.naturalHeight ? { width: img.naturalWidth, height: img.naturalHeight } : null);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** A picked file as a photo, with its size; null if it can't be opened here (UNOPENED_PHOTO says so). */
export async function openPhoto(file: Blob): Promise<CardImage | null> {
  if (file.type && !file.type.startsWith('image/')) return null;
  const url = await blobToDataURL(file).catch(() => null);
  const size = url ? await measureImage(url) : null;
  return url && size ? { url, ...size } : null;
}
