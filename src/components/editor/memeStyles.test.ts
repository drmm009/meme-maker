import { describe, it, expect } from 'vitest';
import { applyMemeStyle, memeFrame, STYLE_PLACEHOLDER, styleCaptionIndex } from './memeStyles';
import type { StyleDoc } from './memeStyles';
import type { MemeCaption } from '../../model/memeDocument';
import { caps } from '../canvas/testing/fixtures';

const band = { enabled: false, bgColor: '#000000', ownColor: true, height: 140 };
const doc = (captions: Partial<MemeCaption>[]): StyleDoc => ({
  captions: caps(captions),
  canvasHeader: { ...band },
  canvasFooter: { ...band },
  demotivational: { enabled: false, title: 'T', subtitle: 'S' },
});

describe('styleCaptionIndex', () => {
  it('takes the style caption, else a placed one, else an only caption, else a top line, else none', () => {
    expect(styleCaptionIndex([{ id: 'a', y: 0.1 }, { id: 'b', styleCaption: true }])).toBe(1);
    expect(styleCaptionIndex([{ id: 'a', y: 0.1 }, { id: 'b', isHeaderCaption: true }])).toBe(1);
    expect(styleCaptionIndex([{ id: 'a', y: 0.6 }, { id: 'card', isTweetCard: true }])).toBe(0);
    expect(styleCaptionIndex([{ id: 'bottom', y: 0.9 }, { id: 'top', y: 0.1 }])).toBe(1);
    // Labels on the people, as Distracted Boyfriend's: none taken.
    expect(styleCaptionIndex([{ id: 'a', y: 0.5 }, { id: 'b', y: 0.55 }, { id: 'c', y: 0.6 }])).toBe(-1);
  });
});

describe('applyMemeStyle', () => {
  it('puts the caption in a white header over a framed picture (Caption)', () => {
    const out = applyMemeStyle(doc([{ id: 'top', text: 'My face when', y: 0.1, fontFamily: 'Impact', stroke: '#000', effect: 'arch', curve: 40 }]), 'caption', '#ffffff', 1000);
    expect(out.captions[0]).toMatchObject({ id: 'top', text: 'My face when', isHeaderCaption: true, align: 'left', color: '#111111', stroke: 'transparent', styleCaption: true });
    expect(out.captions[0].effect).toBeUndefined();
    expect(out.captions[0].curve).toBeUndefined();
    expect(out.canvasHeader).toMatchObject({ enabled: true, bgColor: '#ffffff', ownColor: true });
    expect(out.canvasHeader.height).toBeGreaterThanOrEqual(110);
    expect(out.canvasFooter.enabled).toBe(false);
    expect(out.memeStyle).toEqual({ id: 'caption', color: '#ffffff' });
    expect(memeFrame(out.memeStyle)).toMatchObject({ color: '#ffffff', radius: expect.any(Number) });
  });

  it('moves it between styles, keeping its words, and frames only Caption and Polaroid', () => {
    let d = doc([{ id: 'top', text: 'Hi', y: 0.1 }]);
    const bars = applyMemeStyle(d, 'bars', '#000000');
    expect(bars.canvasHeader.enabled && bars.canvasFooter.enabled).toBe(true);
    expect(bars.canvasFooter.height).toBe(bars.canvasHeader.height);
    expect(bars.captions[0]).toMatchObject({ isHeaderCaption: true, color: '#ffffff', fontFamily: 'Impact, sans-serif' });
    expect(memeFrame(bars.memeStyle)).toBeNull();
    d = { ...d, ...bars };
    const news = applyMemeStyle(d, 'news', '#ffffff');
    expect(news.captions[0]).toMatchObject({ text: 'Hi', isBreakingNews: true });
    expect(news.captions[0].isHeaderCaption).toBeUndefined();
    expect(news.canvasHeader.enabled || news.canvasFooter.enabled).toBe(false);
    d = { ...d, ...news };
    const polaroid = applyMemeStyle(d, 'polaroid', '#ffd60a');
    expect(polaroid.captions[0]).toMatchObject({ text: 'Hi', isFooterCaption: true });
    expect(polaroid.captions[0].isBreakingNews).toBeUndefined();
    expect(polaroid.canvasFooter).toMatchObject({ enabled: true, bgColor: '#ffd60a' });
    expect(memeFrame(polaroid.memeStyle)).toMatchObject({ color: '#ffd60a', radius: 0 });
    const poster = applyMemeStyle({ ...d, ...polaroid }, 'poster', '#ffffff');
    expect(poster.demotivational).toMatchObject({ enabled: true, title: 'Hi' });
    expect(poster.memeStyle.color).toBe('#000000');
  });

  it('adds a caption on top when the meme has none to take', () => {
    const out = applyMemeStyle(doc([{ id: 'a', y: 0.5, zIndex: 4 }, { id: 'b', y: 0.6, zIndex: 2 }]), 'classic', '#ffffff', 1080, 'new');
    expect(out.captions).toHaveLength(3);
    expect(out.captions[2]).toMatchObject({ id: 'new', text: STYLE_PLACEHOLDER, zIndex: 5, fontFamily: 'Impact, sans-serif', styleCaption: true });
  });
});
