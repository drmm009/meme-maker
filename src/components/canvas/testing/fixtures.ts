// Test stand-ins: layers with only the fields a test sets, a 2D context that only measures text (the
// painters and hit tests read nothing else from them), and a picture that loads.
import type { MemeCaption, MemeImageLayer, MemeSticker } from '../../../model/memeDocument';

export const cap = (o: Partial<MemeCaption> = {}): MemeCaption => o as MemeCaption;
export const stk = (o: Partial<MemeSticker> = {}): MemeSticker => o as MemeSticker;
export const img = (o: Partial<MemeImageLayer> = {}): MemeImageLayer => o as MemeImageLayer;
export const caps = (list: Partial<MemeCaption>[]): MemeCaption[] => list as MemeCaption[];

// Every character `charPx` wide.
export const measuringCtx = (charPx = 10): CanvasRenderingContext2D =>
  ({ font: '', measureText: (s: string) => ({ width: s.length * charPx }) }) as unknown as CanvasRenderingContext2D;

// Any stand-in, as the type the code under test takes.
export const as = <T>(o: unknown): T => o as T;

/** A picture that loads, for jsdom, where none do: `vi.stubGlobal('Image', LoadingImage)`. One made of a file whose words
    are 'broken' (`new File(['broken'], …)`) doesn't. */
export class LoadingImage {
  naturalWidth = 1600;
  naturalHeight = 900;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  set src(url: string) {
    setTimeout(() => (url.endsWith(btoa('broken')) ? this.onerror : this.onload)?.(), 0);
  }
}
