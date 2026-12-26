import { describe, it, expect } from 'vitest';
import { placeGrownText, resized, wholeCard } from './keepTextInView';
import { cap } from '../testing/fixtures';
import type { MemeCaption } from '../../../model/memeDocument';

const room = { top: 0, bottom: 720 };
const W = 1080;
const top = (at: { cy: number }, h: number) => at.cy - h / 2;

describe('placeGrownText', () => {
  it('grows a top text down and a bottom text up, each keeping its distance from its edge', () => {
    const one = { cx: 540, cy: 108, w: 300, h: 80 };
    const three = placeGrownText(one, 900, 200, room, W);
    expect(top(three, 200)).toBe(top(one, 80));
    const low = { ...one, cy: 612 };
    const up = placeGrownText(low, 900, 200, room, W);
    expect(up.cy + 100).toBe(low.cy + 40);
  });

  it('puts it back where it was when the words go again', () => {
    const one = { cx: 540, cy: 108, w: 300, h: 80 };
    const three = placeGrownText(one, 900, 200, room, W);
    expect(placeGrownText({ ...three, w: 900, h: 200 }, 300, 80, room, W)).toEqual({ cx: 540, cy: 108 });
  });

  it('keeps the middle of a text away from the edges, until it would leave the picture', () => {
    const label = { cx: 540, cy: 460, w: 300, h: 80 };
    expect(placeGrownText(label, 300, 200, room, W)).toEqual({ cx: 540, cy: 460 });
    expect(placeGrownText(label, 300, 520, room, W).cy).toBe(720 - 12 - 260);
    // Too tall for the picture: across its middle.
    expect(placeGrownText(label, 300, 900, room, W).cy).toBe(360);
  });

  it('brings one by the side in as it widens', () => {
    const side = { cx: 160, cy: 360, w: 200, h: 80 };
    expect(placeGrownText(side, 600, 80, room, W).cx).toBe(12 + 300);
    // One nearer the side than that stays as near.
    expect(placeGrownText({ ...side, cx: 104 }, 600, 80, room, W).cx).toBe(4 + 300);
  });

  it('leaves one dragged partly off the picture where it is', () => {
    const off = { cx: 540, cy: 10, w: 300, h: 80 };
    expect(placeGrownText(off, 300, 200, room, W)).toEqual({ cx: 540, cy: 10 });
    const aside = { cx: 20, cy: 360, w: 300, h: 80 };
    expect(placeGrownText(aside, 600, 80, room, W)).toEqual({ cx: 20, cy: 360 });
  });

  it('goes by the room a turned text takes', () => {
    // On its side its width is its height.
    const up = { cx: 540, cy: 360, w: 300, h: 80 };
    expect(placeGrownText(up, 700, 80, { top: 0, bottom: 720 }, W, 90)).toEqual({ cx: 540, cy: 360 });
    // Its lower end near the bottom edge, that end stays and it grows up.
    expect(placeGrownText({ ...up, cy: 500 }, 600, 80, room, W, 90).cy).toBeCloseTo(350);
  });
});

describe('resized', () => {
  it('is about the words and their shape, not where they are or their colour', () => {
    const a = cap({ id: 'a', text: 'hi', fontSize: 40, x: 0.5, y: 0.5, color: '#fff' });
    expect(resized(a, { ...a, text: 'hi there' })).toBe(true);
    expect(resized(a, { ...a, fontSize: 41 })).toBe(true);
    expect(resized(a, { ...a, x: 0.6, color: '#000', rotation: 20 })).toBe(false);
  });
});

describe('wholeCard', () => {
  // A card half as tall again as it is wide, on a canvas 1000 wide.
  const height = (c: MemeCaption) => (c.width || 0.88) * 1500;
  const card = cap({ id: 'c', isInstagramCard: true, width: 0.7 });

  it('makes a card too tall to show whole narrower, a new one or one written longer', () => {
    const small = wholeCard(undefined, card, height, 690);
    expect(height(small)).toBeLessThanOrEqual(690);
    expect(height(small)).toBeGreaterThan(640);
    const tall = (c: MemeCaption) => height(c) * (c.text === 'long' ? 2 : 1);
    expect(wholeCard(card, { ...card, text: 'long' }, tall, 1200).width).toBeLessThan(0.41);
    expect(wholeCard(undefined, card, height, 1100)).toBe(card);
  });

  it('leaves one sized by hand', () => {
    const bigger = { ...card, width: 0.9 };
    expect(wholeCard(card, bigger, height, 1100)).toBe(bigger);
    const edited = { ...bigger, text: 'more' };
    expect(wholeCard(bigger, edited, height, 1100)).toBe(edited);
  });
});
