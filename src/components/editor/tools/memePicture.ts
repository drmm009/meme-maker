import { useMemeEditorStore } from '../store/useMemeEditorStore';

/** The meme's own picture, for the tools that show what they do on it: the template's, else the first photo on a blank
    canvas, else null. */
export function useMemePicture(): string | null {
  const template = useMemeEditorStore((s) => s.activeTemplate);
  const photo = useMemeEditorStore((s) => s.imageLayers?.find((l) => l.url)?.url);
  return (!template?.canvasOnly && (template?.rawImageUrl || template?.imageUrl)) || photo || null;
}
