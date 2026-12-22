import { describe, it, expect } from 'vitest';
import type Konva from 'konva';
import { applyMotion, applyPunch } from './nodeMotion';
import type { VideoClip } from '../../../model/videoProject';

type Rect = { x: number; y: number; width: number; height: number };
interface Attrs { crop: Rect; opacity: number; x: number; slid: boolean; image: { videoWidth: number; videoHeight: number } | null; [k: string]: unknown }

// A stand-in for a Konva image node showing a 640x360 frame.
const fakeNode = (attrs: Partial<Attrs> = {}) => {
  const a: Attrs = { crop: { x: 0, y: 0, width: 0, height: 0 }, opacity: 1, x: 0, slid: false, image: { videoWidth: 640, videoHeight: 360 }, ...attrs };
  const node = {
    a,
    image: () => a.image,
    crop: (c?: Rect) => (c === undefined ? a.crop : (a.crop = c)),
    cropWidth: () => a.crop.width,
    opacity: (v?: number) => (v === undefined ? a.opacity : (a.opacity = v)),
    x: (v?: number) => (v === undefined ? a.x : (a.x = v)),
    getAttr: (k: string) => a[k],
    setAttr: (k: string, v: unknown) => { a[k] = v; },
  };
  return node as unknown as Konva.Image & { a: Attrs };
};

describe('applyPunch', () => {
  it('crops in for a zoom and back out after it', () => {
    const node = fakeNode();
    expect(applyPunch(node, 1.25)).toBe(true);
    expect(node.a.crop).toEqual({ x: 64, y: 36, width: 512, height: 288 });
    expect(applyPunch(node, 1)).toBe(true);
    expect(node.a.crop.width).toBe(0);
    expect(applyPunch(node, 1)).toBe(false); // already uncropped
  });

  it('shows the clip’s crop, and zooms a punch inside it', () => {
    const node = fakeNode();
    const crop = { x: 0.5, y: 0, width: 0.5, height: 1 };
    expect(applyPunch(node, 1, crop)).toBe(true);
    expect(node.a.crop).toEqual({ x: 320, y: 0, width: 320, height: 360 });
    expect(applyPunch(node, 1, crop)).toBe(false); // already showing it
    applyPunch(node, 2, crop);
    expect(node.a.crop).toEqual({ x: 400, y: 90, width: 160, height: 180 });
  });

  it('waits for the frame to load', () => {
    expect(applyPunch(fakeNode({ image: null }), 2)).toBe(false);
  });
});

describe('applyMotion', () => {
  const a: VideoClip = { id: 'a', type: 'video', url: 'a.mp4', startMs: 0, endMs: 2000, x: 0 };
  const fade: VideoClip = { id: 'b', type: 'video', url: 'b.mp4', startMs: 2000, endMs: 4000, x: 0, transitionIn: { type: 'fade', durationMs: 1000 } };
  const slide: VideoClip = { ...fade, transitionIn: { type: 'slide', durationMs: 1000 } };

  it('fades a clip in across a fade transition', () => {
    const node = fakeNode({ opacity: 0 });
    expect(applyMotion(node, fade, { items: [a, fade], playhead: 2250 })).toBe(true);
    expect(node.a.opacity).toBeGreaterThan(0);
    expect(node.a.opacity).toBeLessThan(1);
    applyMotion(node, fade, { items: [a, fade], playhead: 3000 });
    expect(node.a.opacity).toBe(1);
  });

  it('slides a clip in from the side, then puts it back', () => {
    const node = fakeNode();
    applyMotion(node, slide, { items: [a, slide], playhead: 2100 });
    expect(node.a.x).toBeGreaterThan(0);
    expect(node.a.slid).toBe(true);
    applyMotion(node, slide, { items: [a, slide], playhead: 3500 });
    expect(node.a.x).toBe(0);
    expect(node.a.slid).toBe(false);
  });

  it('zooms in on a punch', () => {
    const punched = { ...a, punches: [500] };
    const node = fakeNode();
    applyMotion(node, punched, { items: [punched], playhead: 560 });
    expect(node.a.crop.width).toBeGreaterThan(0);
    expect(node.a.crop.width).toBeLessThan(640);
  });

  it('keeps a see-through clip see-through, and fades it from there', () => {
    const node = fakeNode();
    const half = { ...fade, opacity: 0.5 };
    applyMotion(node, half, { items: [a, half], playhead: 3000 });
    expect(node.a.opacity).toBe(0.5);
    const plain = fakeNode();
    applyMotion(plain, fade, { items: [a, fade], playhead: 2250 });
    applyMotion(node, half, { items: [a, half], playhead: 2250 });
    expect(node.a.opacity).toBeCloseTo(plain.a.opacity * 0.5);
  });

  it('changes nothing for a plain clip mid-way', () => {
    expect(applyMotion(fakeNode(), a, { items: [a], playhead: 1000 })).toBe(false);
  });
});
