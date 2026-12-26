// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import useHeroTurn, { HOLD_MS } from './useHeroTurn';

// Says whether the banner is on screen.
let setOnScreen: (on: boolean) => void = () => {};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: (entries: Array<{ isIntersecting: boolean }>) => void) {
        setOnScreen = (on) => cb([{ isIntersecting: on }]);
      }
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const banner = { current: document.createElement('div') };
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe('useHeroTurn', () => {
  it('counts up while the banner is on screen, and holds while it is not', () => {
    const { result } = renderHook(() => useHeroTurn(banner));
    wait(HOLD_MS * 3);
    expect(result.current).toBe(0);
    act(() => setOnScreen(true));
    wait(HOLD_MS);
    expect(result.current).toBe(1);
    wait(HOLD_MS);
    expect(result.current).toBe(2);
    act(() => setOnScreen(false));
    wait(HOLD_MS * 3);
    expect(result.current).toBe(2);
  });

  it('never turns when the system asks for less motion', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: /reduced-motion/.test(query), addEventListener() {}, removeEventListener() {} }));
    const { result } = renderHook(() => useHeroTurn(banner));
    act(() => setOnScreen(true));
    wait(HOLD_MS * 3);
    expect(result.current).toBe(0);
  });
});
