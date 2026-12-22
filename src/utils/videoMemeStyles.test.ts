import { describe, it, expect } from 'vitest';
import { applyVideoMemeStyle, STYLE_TEXT, videoStyleTextIndex } from './videoMemeStyles';
import type { Clip } from '../model/videoProject';

const band = { enabled: false, bgColor: '#000000', height: 120 };
// A square stage (800 x 800) and a box 400 x 60 for any text.
// Clips with only the fields these tests need.
const clips = (list: object[]) => list as Clip[];
const doc = (items: object[]) => ({ items: clips(items), videoHeader: { ...band }, videoFooter: { ...band }, canvasAspectRatio: 1 });
const measure = () => ({ width: 400, height: 60 });

describe('videoStyleTextIndex', () => {
  it('takes the styled text, else the only text, else a top line, else none; auto captions are left alone', () => {
    expect(videoStyleTextIndex(clips([{ id: 'v', type: 'video' }, { id: 't', type: 'text', y: 500 }]), 800)).toBe(1);
    expect(videoStyleTextIndex(clips([{ id: 'a', type: 'text', y: 50 }, { id: 'b', type: 'text', memeStyle: 'caption' }]), 800)).toBe(1);
    expect(videoStyleTextIndex(clips([{ id: 'low', type: 'text', y: 700 }, { id: 'top', type: 'text', y: 40 }]), 800)).toBe(1);
    expect(videoStyleTextIndex(clips([{ id: 'a', type: 'text', y: 400 }, { id: 'b', type: 'text', y: 500 }]), 800)).toBe(-1);
    expect(videoStyleTextIndex(clips([{ id: 'c', type: 'text', y: 10, autoCaption: true }]), 800)).toBe(-1);
  });
});

describe('applyVideoMemeStyle', () => {
  it('puts the text in a header bar sized to it, left-aligned and dark on white (Caption)', () => {
    const out = applyVideoMemeStyle(doc([{ id: 't', type: 'text', text: 'Hi', y: 300, effect: 'arch', curve: 40 }]), 'caption', '#ffffff', measure);
    expect(out.videoHeader).toEqual({ enabled: true, bgColor: '#ffffff', height: 112 });
    expect(out.videoFooter.enabled).toBe(false);
    expect(out.update?.id).toBe('t');
    expect(out.update?.patch).toMatchObject({ memeStyle: 'caption', align: 'left', color: '#111111', stroke: 'transparent', effect: undefined, curve: 0, x: 30, y: 26 });
    expect(out.add).toBeNull();
  });

  it('centres it in a footer bar (Polaroid), in both bars (Black bars), over the picture (Classic, Subtitle)', () => {
    const d = doc([{ id: 't', type: 'text', text: 'Hi', y: 300 }]);
    const polaroid = applyVideoMemeStyle(d, 'polaroid', '#ffd60a', measure);
    expect(polaroid.videoFooter).toEqual({ enabled: true, bgColor: '#ffd60a', height: 112 });
    expect(polaroid.videoHeader.enabled).toBe(false);
    expect(polaroid.update?.patch).toMatchObject({ x: 200, y: 800 - 112 + 26 });
    const bars = applyVideoMemeStyle(d, 'bars', '#000000', measure);
    expect([bars.videoHeader.enabled, bars.videoFooter.enabled, bars.videoFooter.height]).toEqual([true, true, 112]);
    expect(bars.update?.patch).toMatchObject({ color: '#ffffff', fontFamily: 'Impact, sans-serif', x: 200, y: 26 });
    const classic = applyVideoMemeStyle(d, 'classic', '#ffffff', measure);
    expect(classic.videoHeader.enabled || classic.videoFooter.enabled).toBe(false);
    expect(classic.update?.patch).toMatchObject({ stroke: '#000000', x: 200, y: 24 });
    expect(applyVideoMemeStyle(d, 'subtitle', '#ffffff', measure).update?.patch).toMatchObject({ y: 800 - 60 - 40 });
  });

  it('adds a text when the video has none to take', () => {
    const out = applyVideoMemeStyle(doc([{ id: 'v', type: 'video' }]), 'classic', '#ffffff', measure);
    expect(out.update).toBeNull();
    expect(out.add).toMatchObject({ type: 'text', text: STYLE_TEXT, memeStyle: 'classic' });
  });
});
