// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { downloadImageHelper } from './downloadHelper';

describe('downloadHelper.downloadImageHelper', () => {
  const TINY_PNG =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

  let originalCreateElement: typeof document.createElement;
  let clickedLink: HTMLAnchorElement | null = null;

  beforeEach(() => {
    clickedLink = null;
    originalCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = originalCreateElement(tag);
      if (tag === 'a') {
        el.click = vi.fn(() => {
          clickedLink = el as HTMLAnchorElement;
        });
      }
      return el;
    });

    if (!globalThis.URL.createObjectURL) {
      globalThis.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    } else {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url');
    }
    if (!globalThis.URL.revokeObjectURL) {
      globalThis.URL.revokeObjectURL = vi.fn();
    } else {
      vi.spyOn(URL, 'revokeObjectURL').mockReturnValue();
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('triggers anchor download for data URL without throwing', async () => {
    await downloadImageHelper(TINY_PNG, 'test-meme.png');

    expect(clickedLink).not.toBeNull();
    expect(clickedLink!.download).toBe('test-meme.png');
    expect(clickedLink!.href).toContain('blob:mock-url');
  });

  // The browser as another device.
  const as = (userAgent: string, share: () => Promise<void>) => {
    vi.stubGlobal('navigator', { userAgent, platform: '', maxTouchPoints: 5, canShare: () => true, share });
  };
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';

  it('downloads where files can be shared too: Android and computers', async () => {
    const share = vi.fn(async () => {});
    for (const ua of ['Mozilla/5.0 (Linux; Android 15) Chrome/142.0 Mobile Safari/537.36', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/142.0 Safari/537.36']) {
      clickedLink = null;
      as(ua, share);
      expect(await downloadImageHelper(TINY_PNG, 'meme.png')).toBe(true);
      expect(clickedLink!.download).toBe('meme.png');
    }
    expect(share).not.toHaveBeenCalled();
  });

  it('opens an iPhone’s share sheet, which saves into Photos, and knows when it was closed', async () => {
    const share = vi.fn(async () => {});
    as(IPHONE, share);
    expect(await downloadImageHelper(TINY_PNG, 'share-test.png')).toBe(true);
    expect(share).toHaveBeenCalledTimes(1);
    as(IPHONE, async () => { throw new DOMException('closed', 'AbortError'); });
    expect(await downloadImageHelper(TINY_PNG, 'share-test.png')).toBe(false);
    expect(clickedLink).toBeNull();
  });
});
