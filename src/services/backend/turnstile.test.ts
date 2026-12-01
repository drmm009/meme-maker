// @vitest-environment jsdom
// The bot check's loader: Cloudflare's script is added once, only when asked for, and a failed load
// can be tried again.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

let turnstile: typeof import('./turnstile');

beforeEach(async () => {
  vi.resetModules();
  document.head.querySelectorAll('script[src*="turnstile"]').forEach((s) => s.remove());
  delete window.turnstile;
  turnstile = await import('./turnstile');
});

afterEach(() => {
  delete window.turnstile;
  delete window.__memelimeTurnstileReady;
});

const scripts = () => [...document.head.querySelectorAll('script[src*="challenges.cloudflare.com/turnstile"]')] as HTMLScriptElement[];

describe('loadTurnstile', () => {
  it('adds Cloudflare\'s script once, explicitly rendered, and resolves when it is ready', async () => {
    expect(scripts()).toHaveLength(0);
    const first = turnstile.loadTurnstile();
    const again = turnstile.loadTurnstile();
    expect(scripts()).toHaveLength(1);
    expect(scripts()[0].src).toContain('render=explicit');
    const api = { render: vi.fn(), reset: vi.fn(), remove: vi.fn() };
    window.turnstile = api;
    window.__memelimeTurnstileReady?.();
    expect(await first).toBe(api);
    expect(await again).toBe(api);
  });

  it('lets a failed load be tried again', async () => {
    const first = turnstile.loadTurnstile();
    scripts()[0].onerror?.(new Event('error'));
    await expect(first).rejects.toThrow(/failed to load/);
    turnstile.loadTurnstile();
    expect(scripts()).toHaveLength(2);
  });
});
