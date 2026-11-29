import { describe, expect, it } from 'vitest';
import { wrapTextLines } from '../draw/text';

// A fake 2D context where every character is 10px wide (and the font is whatever was set last).
const fakeCtx = () => ({
  font: '',
  textAlign: 'left',
  textBaseline: 'alphabetic',
  measureText: (s: string) => ({ width: s.length * 10 }),
}) as unknown as CanvasRenderingContext2D;

describe('wrapTextLines', () => {
  it('keeps where each line came from in the text', () => {
    const lines = wrapTextLines(fakeCtx(), 'WHEN YOU FINALLY', 100);
    expect(lines.map((l: { text: string }) => l.text)).toEqual(['WHEN YOU', 'FINALLY']);
    expect(lines.map((l: { start: number; end: number }) => [l.start, l.end])).toEqual([[0, 8], [9, 16]]);
  });

  it('maps a run of spaces drawn as one to the last of them', () => {
    const [line] = wrapTextLines(fakeCtx(), 'A   B', 100);
    expect(line.text).toBe('A B');
    expect(line.map).toEqual([0, 3, 4]);
  });

  it('counts explicit line breaks and broken words', () => {
    const lines = wrapTextLines(fakeCtx(), 'AB\nCCCCCCC', 50);
    expect(lines.map((l: { text: string; start: number }) => [l.text, l.start])).toEqual([['AB', 0], ['CCCCC', 3], ['CC', 8]]);
  });
});
