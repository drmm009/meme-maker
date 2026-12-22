// The editor's way of taking a picture from the device: a file input's image as a data: URL (it
// outlives the page, so drafts and saved memes keep it). Photo layers, the main photo and the
// social cards' photos all come through here.
import { blobToDataURL } from '../../utils/galleryStore';
import type { CardImage, ImageSize } from '../../model/memeDocument';

export interface FileInputEvent {
  target: { files?: FileList | null; value: string };
}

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

// The picked image with its size, for a social card's photo.
export async function readCardImage(e: FileInputEvent): Promise<CardImage | null> {
  const url = await readImageFile(e);
  if (!url) return null;
  const size = await measureImage(url);
  return size ? { url, ...size } : null;
}
