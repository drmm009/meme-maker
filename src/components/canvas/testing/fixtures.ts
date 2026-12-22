// Test stand-ins: layers with only the fields a test sets, and a 2D context that only measures
// text. The painters and hit tests read nothing else from them.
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
