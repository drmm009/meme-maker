import { describe, it, expect } from 'vitest';
import { createMemeEditorStore } from './useMemeEditorStore';
import type { EditorTemplate } from './useMemeEditorStore';
import { canvasFacts, flipMeme, reshape, stageNow } from './reshape';

// A 3:2 picture with a label and a sticker on it, its canvas saying how big it is.
const meme = (o: object = {}) => {
  const store = createMemeEditorStore({ id: 't', name: 'T', imageUrl: 'a.jpg', defaultCaptions: [{ id: 'c', text: 'DEVELOPER', x: 0.55, y: 0.65, width: 0.25, fontSize: 45 }], ...o } as EditorTemplate);
  store.setState({ stickers: [{ id: 's', emoji: '👑', x: 0.6, y: 0.1, scale: 2 }] } as never);
  canvasFacts(store, () => ({ natural: { w: 1500, h: 1000 }, boxes: {} }));
  return store;
};
const size = (store: ReturnType<typeof meme>, aspectRatio: string) => reshape(store, () => store.getState().setAspectRatio(aspectRatio));
const laid = (store: ReturnType<typeof meme>) => {
  const { captions, stickers } = store.getState();
  return JSON.parse(JSON.stringify([captions, stickers]));
};

describe('reshape', () => {
  it('keeps what is on the picture with it, and puts it back exactly after any number of sizes', () => {
    const store = meme();
    const before = laid(store);
    size(store, '1:1');
    // The picture is now the middle two thirds.
    expect(store.getState().captions[0].y).toBeCloseTo((0.65 * 720 + 180) / 1080);
    for (const s of ['9:16', '4:5', '16:9', 'original']) size(store, s);
    expect(laid(store)).toEqual(before);
  });

  it('starts from what has been moved since', () => {
    const store = meme();
    size(store, '1:1');
    store.getState().patchLayer('stickers', 's', { x: 0.1 });
    size(store, '9:16');
    size(store, 'original');
    expect(store.getState().stickers[0].x).toBeCloseTo(0.1);
    expect(store.getState().captions[0].x).toBeCloseTo(0.55);
  });

  it('leaves everything alone where no canvas shows the meme, or its shape is the same', () => {
    const store = createMemeEditorStore({ id: 't', imageUrl: 'a.jpg', defaultCaptions: [{ id: 'c', text: 'A', x: 0.5, y: 0.5 }] } as unknown as EditorTemplate);
    const { captions } = store.getState();
    reshape(store, () => store.getState().setAspectRatio('9:16'));
    expect(store.getState().captions).toBe(captions);
    expect(stageNow(store)).toBeNull();
    const shown = meme();
    const was = shown.getState().captions;
    reshape(shown, () => shown.getState().setCanvasBgColor('#000000'));
    expect(shown.getState().captions).toBe(was);
  });
});

describe('flipMeme', () => {
  it('turns the picture and moves everything on it over', () => {
    const store = meme();
    flipMeme(store);
    expect(store.getState().canvasFlipX).toBe(true);
    expect(store.getState().captions[0]).toMatchObject({ y: 0.65, text: 'DEVELOPER' });
    expect(store.getState().captions[0].x).toBeCloseTo(0.45);
    expect(store.getState().stickers[0]).toMatchObject({ x: 0.4, flipX: true });
    flipMeme(store);
    expect(store.getState().canvasFlipX).toBe(false);
    expect(store.getState().captions[0].x).toBeCloseTo(0.55);
  });
});
