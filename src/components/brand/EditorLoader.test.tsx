// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import EditorLoader from './EditorLoader';
import { LIME_MOVING, LIME_SECONDS, LOOP_REST, loopTime } from './limeGeometry';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('EditorLoader', () => {
  it('says what is loading, with the slice', () => {
    const { container } = render(<EditorLoader label="Loading video editor…" />);
    expect(screen.getByRole('status').textContent).toBe('Loading video editor…');
    expect(container.querySelector('.editor-loader svg.lime-mark')).toBeTruthy();
  });

  it('keeps the slice playing after one play is over', () => {
    let frame: FrameRequestCallback | null = null;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      frame = cb;
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', () => {});
    render(<EditorLoader />);
    const tick = (ms: number) => act(() => {
      const cb = frame;
      frame = null;
      cb?.(ms);
    });
    tick(0);
    tick((LIME_SECONDS + LOOP_REST + 0.5) * 1000);
    // Past the end of a play it asks for another frame: it loops.
    expect(frame).not.toBeNull();
  });

  it('loops only the part where the slice moves, resting whole between', () => {
    const cycle = LIME_MOVING.end - LIME_MOVING.start + LOOP_REST;
    expect(loopTime(0)).toBe(0);
    expect(loopTime(LOOP_REST + 1)).toBeCloseTo(LIME_MOVING.start + 1);
    expect(loopTime(cycle + LOOP_REST + 1)).toBeCloseTo(LIME_MOVING.start + 1);
    expect(loopTime(cycle - 0.01)).toBeLessThan(LIME_MOVING.end);
  });
});
