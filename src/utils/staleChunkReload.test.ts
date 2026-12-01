// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { installStaleChunkReload } from './staleChunkReload';

function fakeWindow() {
  const target = new EventTarget();
  const store = new Map<string, string>();
  const reload = vi.fn();
  const win = {
    addEventListener: target.addEventListener.bind(target),
    sessionStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) },
    location: { reload },
  } as unknown as Window;
  const fail = () => {
    const event = new Event('vite:preloadError', { cancelable: true });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  };
  return { win, reload, fail };
}

describe('installStaleChunkReload', () => {
  it('reloads once into the new version, and lets a repeat failure show', () => {
    let t = 1_000_000;
    const { win, reload, fail } = fakeWindow();
    installStaleChunkReload(win, () => t);
    expect(fail()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    t += 5000;
    expect(fail()).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
    t += 60000;
    expect(fail()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });
});
