import { describe, it, expect } from 'vitest';
import { cloneSnapshot, sameSnapshot } from './cloneSnapshot';

const PHOTO = `data:image/jpeg;base64,${'A'.repeat(1000)}`;

describe('cloneSnapshot', () => {
  const meme = () => ({
    captions: [{ id: 'c1', text: 'TOP', x: 0.5, y: 0.1, shadow: { blur: 4 } }],
    imageLayers: [{ id: 'p1', url: PHOTO, originalUrl: PHOTO }],
    activeTemplate: { id: 't1', imageUrl: PHOTO, defaultCaptions: [] },
    slotImages: [PHOTO, null],
    canvasFlipX: false,
    memeStyle: undefined,
  });

  it('gives the step its own objects and arrays, with the same values', () => {
    const doc = meme();
    const step = cloneSnapshot(doc);
    expect(step).toEqual(doc);
    expect(step).not.toBe(doc);
    expect(step.captions).not.toBe(doc.captions);
    expect(step.captions[0]).not.toBe(doc.captions[0]);
    expect(step.captions[0].shadow).not.toBe(doc.captions[0].shadow);
    expect(step.imageLayers[0]).not.toBe(doc.imageLayers[0]);
    expect(step.activeTemplate.defaultCaptions).not.toBe(doc.activeTemplate.defaultCaptions);
  });

  it('keeps the step as it was when the meme is changed in place afterwards', () => {
    const doc = meme();
    const step = cloneSnapshot(doc);
    doc.captions[0].text = 'CHANGED';
    doc.captions[0].shadow.blur = 99;
    doc.imageLayers.push({ id: 'p2', url: 'x', originalUrl: 'x' });
    doc.slotImages[1] = PHOTO;
    expect(step.captions[0]).toMatchObject({ text: 'TOP', shadow: { blur: 4 } });
    expect(step.imageLayers).toHaveLength(1);
    expect(step.slotImages[1]).toBe(null);
  });

  it('keeps the pictures, and keys whose value is undefined', () => {
    const step = cloneSnapshot(meme());
    expect(step.imageLayers[0].url).toBe(PHOTO);
    expect(step.slotImages[0]).toBe(PHOTO);
    expect('memeStyle' in step).toBe(true);
  });

  it('shares Blobs, which cannot be changed', () => {
    const file = new Blob(['x'], { type: 'image/png' });
    expect(cloneSnapshot({ file }).file).toBe(file);
  });

  it('copies other objects whole: a Date, a Map, a typed array', () => {
    const when = new Date(2026, 11, 21);
    const tags = new Map([['a', 1]]);
    const mask = new Uint8Array([1, 2, 3]);
    const step = cloneSnapshot({ when, tags, mask });
    expect(step.when).not.toBe(when);
    expect(step.when.getTime()).toBe(when.getTime());
    expect(step.tags).not.toBe(tags);
    expect([...step.tags]).toEqual([['a', 1]]);
    expect(step.mask).not.toBe(mask);
    expect([...step.mask]).toEqual([1, 2, 3]);
  });

  it('shares what it cannot copy, instead of failing', () => {
    const onLoad = () => {};
    expect(cloneSnapshot({ onLoad }).onLoad).toBe(onLoad);
  });

  it('copies objects without a prototype', () => {
    const bag = Object.assign(Object.create(null), { a: { b: 1 } });
    const step = cloneSnapshot(bag);
    expect(Object.getPrototypeOf(step)).toBe(null);
    expect(step.a).toEqual({ b: 1 });
    expect(step.a).not.toBe(bag.a);
  });
});

describe('sameSnapshot', () => {
  const step = () => ({ captions: [{ id: 'a', text: 'hi', x: 0.5, gradient: ['#fff', '#000'] }], template: null, picture: 'data:image/png;base64,AAAA' });

  it('finds a copy the same, and a key set to undefined as good as none', () => {
    expect(sameSnapshot(step(), cloneSnapshot(step()))).toBe(true);
    expect(sameSnapshot(step(), { ...step(), stroke: undefined })).toBe(true);
    expect(sameSnapshot(NaN, NaN)).toBe(true);
  });

  it('finds any change, however deep', () => {
    const other = step();
    other.captions[0].gradient[1] = '#111';
    expect(sameSnapshot(step(), other)).toBe(false);
    expect(sameSnapshot(step(), { ...step(), captions: [] })).toBe(false);
    expect(sameSnapshot(step(), { ...step(), template: {} })).toBe(false);
    expect(sameSnapshot([], {})).toBe(false);
    expect(sameSnapshot(new Date(0), new Date(0))).toBe(false);
  });
});
