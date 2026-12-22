import { describe, it, expect } from 'vitest';
import { canvasAspectOf, getCanvasSize } from './canvasSize';

describe('canvasAspectOf', () => {
  it('names the square of older stickers, saved as the number 1, as 1:1', () => {
    expect(canvasAspectOf(1)).toBe('1:1');
    expect(canvasAspectOf('1')).toBe('1:1');
  });

  it('keeps the shapes the editor names, and gives the rest Original', () => {
    for (const shape of ['original', '1:1', '4:5', '9:16', '16:9']) expect(canvasAspectOf(shape)).toBe(shape);
    for (const none of [undefined, null, '', 0, 16 / 9, {}]) expect(canvasAspectOf(none)).toBe('original');
  });

  it('draws the square at full size', () => {
    expect(getCanvasSize('1:1', { width: 512, height: 512 }, { w: 512, h: 512 })).toEqual({ canvasW: 1080, canvasH: 1080 });
  });
});
