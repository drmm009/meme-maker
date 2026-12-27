import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { useEditorStore } from '../../store/useVideoEditorStore';
import { aspectLabel, canvasAspectFor, canvasIsEmpty, fitCanvasToVideo, originalAspect, pickCanvasShape } from './videoCanvas';

const state = () => useEditorStore.getState() as unknown as { canvasAspectRatio: number; setLayoutSlots: (s: unknown[]) => void; clearItems: () => void };

describe('videoCanvas', () => {
  beforeEach(() => {
    state().clearItems();
    state().setLayoutSlots([]);
    useEditorStore.setState({ canvasAspectRatio: 4 / 3 } as never);
  });

  it('snaps a video to the common shape it is in, else keeps its own', () => {
    expect(canvasAspectFor(1280, 720)).toBe(16 / 9);
    expect(canvasAspectFor(720, 1280)).toBe(9 / 16);
    expect(canvasAspectFor(1080, 1350)).toBe(4 / 5);
    expect(canvasAspectFor(1000, 700)).toBeCloseTo(1000 / 700);
    expect(canvasAspectFor(4000, 1000)).toBe(2.4);
    expect(canvasAspectFor(0, 720)).toBeNull();
    expect(canvasAspectFor(undefined, undefined)).toBeNull();
  });

  it('names shapes', () => {
    expect(aspectLabel(4 / 5)).toBe('4:5');
    expect(aspectLabel(2.35)).toBe('2.35:1');
    expect(aspectLabel(1000 / 700)).toBe('10:7');
  });

  it('keeps a shape picked on Choose Canvas Layout when the first video comes in', () => {
    useEditorStore.setState({ canvasAspectRatio: 4 / 5, canvasShapePicked: true } as never);
    fitCanvasToVideo(1280, 720);
    expect(state().canvasAspectRatio).toBe(4 / 5);
    useEditorStore.setState({ canvasShapePicked: false } as never);
    fitCanvasToVideo(1280, 720);
    expect(state().canvasAspectRatio).toBe(16 / 9);
  });

  it('keeps a shape picked in the size menu when the first video comes in', () => {
    useEditorStore.setState({ canvasShapePicked: false } as never);
    pickCanvasShape(1);
    fitCanvasToVideo(1280, 720);
    expect(state().canvasAspectRatio).toBe(1);
    useEditorStore.setState({ canvasShapePicked: false } as never);
  });

  it('keeps a text written before the first video where it was in the picture', () => {
    useEditorStore.setState({ canvasAspectRatio: 1, items: [{ id: 't', type: 'text', text: 'HI', x: 300, y: 700, width: 200, height: 50 }] } as never);
    fitCanvasToVideo(1280, 720);
    const y = (useEditorStore.getState().items[0] as { y: number }).y;
    // 450 tall now; it was near the foot of 800, and is near the foot still, all of it on the canvas.
    expect(y).toBeGreaterThan(330);
    expect(y).toBeLessThan(450);
  });

  it('fits the canvas to a video, but not a canvas split into panels', () => {
    fitCanvasToVideo(720, 1280);
    expect(state().canvasAspectRatio).toBe(9 / 16);
    state().setLayoutSlots([{ x: 0, y: 0, width: 400, height: 600 }]);
    fitCanvasToVideo(1280, 720);
    expect(state().canvasAspectRatio).toBe(9 / 16);
  });

  it('knows an empty canvas and the first video\'s shape', () => {
    expect(canvasIsEmpty()).toBe(true);
    expect(originalAspect([{ type: 'text' }, { type: 'video', width: 1080, height: 1350 }, { type: 'video', width: 1280, height: 720 }])).toBe(4 / 5);
    expect(originalAspect([{ type: 'audio' }])).toBeNull();
  });
});

describe('caption layouts and the canvas shape', () => {
  const bar = { enabled: true, bgColor: '#000000', height: 120 };
  afterEach(() => useEditorStore.setState({ videoHeader: { ...bar, enabled: false }, videoFooter: { ...bar, enabled: false }, canvasAspectRatio: 4 / 3 } as never));

  it("doesn't reshape a canvas with header or footer bars to a video", () => {
    useEditorStore.setState({ canvasAspectRatio: 1, videoHeader: bar } as never);
    fitCanvasToVideo(720, 1280);
    expect(state().canvasAspectRatio).toBe(1);
  });

  it('moves the footer bar\'s text with the bar when the canvas changes shape', () => {
    useEditorStore.setState({ canvasAspectRatio: 1, videoFooter: bar, items: [
      { id: 'b', type: 'text', text: 'BOTTOM', x: 300, y: 700 },
      { id: 'm', type: 'text', text: 'MIDDLE', x: 300, y: 300 },
    ] } as never);
    useEditorStore.getState().setCanvasAspectRatio(9 / 16);
    const ys = useEditorStore.getState().items.map((i) => Math.round((i as { y: number }).y));
    expect(ys).toEqual([700 + Math.round(800 / (9 / 16)) - 800, 300]);
  });
});
