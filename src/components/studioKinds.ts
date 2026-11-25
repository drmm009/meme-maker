// The kinds of save My Studio shows (MyGallery.tsx), in shelf order, with their names, icon and
// what makes a new one.
import { Clapperboard, ImageIcon, ImagePlay, Scissors } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { SavedVideoMeta } from '../utils/videoDraftStore';

export type StudioKind = 'meme' | 'sticker' | 'gif' | 'video';

// A saved image as App lists it (galleryStore's metadata, with its picture as a URL).
export interface StudioMeme {
  id: string;
  name?: string;
  kind?: string;
  createdAt?: string;
  thumbnailUrl?: string;
  imageUrl?: string;
  rawImageUrl?: string | null;
  isNativeLayout?: boolean;
  layoutDef?: unknown;
  slotImages?: unknown[];
  slotTransforms?: unknown[];
  aspectRatio?: string;
  imageFit?: string;
  captions?: unknown[];
  stickers?: unknown[];
  imageLayers?: unknown[];
}

// One save as My Studio lists it: an image from the gallery or a video from the video editor.
export interface StudioItem {
  kind: StudioKind;
  id: string;
  name: string;
  ms: number;
  thumb: string;
  meme?: StudioMeme;
  video?: SavedVideoMeta;
}

export const STUDIO_KIND_ORDER: StudioKind[] = ['meme', 'sticker', 'gif', 'video'];

export const STUDIO_KINDS: Record<StudioKind, { label: string; plural: string; Icon: LucideIcon; make: string }> = {
  meme: { label: 'Meme', plural: 'Memes', Icon: ImageIcon, make: 'Make a meme' },
  sticker: { label: 'Sticker', plural: 'Stickers', Icon: Scissors, make: 'Make a sticker' },
  gif: { label: 'GIF', plural: 'GIFs', Icon: ImagePlay, make: 'Make a GIF' },
  video: { label: 'Video', plural: 'Videos', Icon: Clapperboard, make: 'Make a video' },
};

export const isStudioKind = (k: unknown): k is StudioKind =>
  typeof k === 'string' && (STUDIO_KIND_ORDER as string[]).includes(k);

// A name made safe for a file: lower case, dashes, at most 60 characters.
export const fileBase = (name: string | undefined, fallback: string): string =>
  String(name || fallback)
    .replace(/[^a-z0-9-_]+/gi, '-')
    .toLowerCase()
    .slice(0, 60) || fallback;

// When a save was made: "Today, 9:12 pm", "Yesterday, 8:03 am", else "12 Nov 2026".
export function savedWhen(ms: number, now = new Date()): string {
  if (!ms) return 'Unknown date';
  const d = new Date(ms);
  const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(d)) / 86400000);
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Yesterday, ${time}`;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
