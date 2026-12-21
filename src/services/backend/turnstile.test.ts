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

describe('turnstileToken', () => {
  type Options = Record<string, (t?: string) => void> & { action?: string };
  const withKey = async (render: (el: HTMLElement, options: Options) => string) => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key');
    vi.resetModules();
    const api = { render: vi.fn(render), reset: vi.fn(), remove: vi.fn() };
    window.turnstile = api as unknown as typeof window.turnstile;
    return { api, mod: await import('./turnstile') };
  };
  const boxes = () => document.querySelectorAll('.turnstile-float');

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it('is empty with no bot check set up, and loads nothing', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '');
    vi.resetModules();
    const none = await import('./turnstile');
    expect(await none.turnstileToken('ai-captions')).toBe('');
    expect(scripts()).toHaveLength(0);
  });

  it("gives up when Cloudflare's script never loads", async () => {
    vi.useFakeTimers();
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key');
    vi.resetModules();
    const mod = await import('./turnstile');
    const token = mod.turnstileToken('ai-captions');
    await vi.advanceTimersByTimeAsync(10001);
    expect(await token).toBe('');
    expect(boxes()).toHaveLength(0);
  });

  it("renders a widget for the action, and takes it away once there's a token", async () => {
    let opts: Options = {};
    const { api, mod } = await withKey((_el, o) => {
      opts = o;
      return 'w1';
    });
    const token = mod.turnstileToken('ai-captions');
    await vi.waitFor(() => expect(api.render).toHaveBeenCalled());
    expect(boxes()).toHaveLength(1);
    opts.callback('tok');
    expect(await token).toBe('tok');
    expect((api.render.mock.calls[0] as unknown as [HTMLElement, Options])[1]).toMatchObject({ sitekey: 'site-key', action: 'ai-captions', appearance: 'interaction-only' });
    expect(api.remove).toHaveBeenCalledWith('w1');
    expect(boxes()).toHaveLength(0);
  });

  it('is empty when the check fails', async () => {
    const { mod } = await withKey((_el, o) => {
      setTimeout(() => o['error-callback']());
      return 'w1';
    });
    expect(await mod.turnstileToken('ai-captions')).toBe('');
    expect(boxes()).toHaveLength(0);
  });

  it('gives up after 10 seconds unseen, or a minute once there is a box to tick', async () => {
    vi.useFakeTimers();
    let opts: Options = {};
    const { mod } = await withKey((_el, o) => {
      opts = o;
      return 'w1';
    });
    const quiet = mod.turnstileToken('ai-captions');
    await vi.advanceTimersByTimeAsync(10001);
    expect(await quiet).toBe('');

    const ticking = mod.turnstileToken('ai-captions');
    await vi.advanceTimersByTimeAsync(5000);
    opts['before-interactive-callback']();
    await vi.advanceTimersByTimeAsync(30000);
    opts.callback('ticked');
    expect(await ticking).toBe('ticked');
  });
});
