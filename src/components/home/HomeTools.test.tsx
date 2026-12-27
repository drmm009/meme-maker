// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import HomeTools from './HomeTools';

// The module name is a variable so typecheck, which has no Node types here, doesn't look for it.
const FS = 'node:fs';
const { existsSync } = (await import(/* @vite-ignore */ FS)) as { existsSync: (file: string) => boolean };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove('no-glass');
});

const cards = () => within(screen.getByRole('navigation', { name: 'Makers' })).getAllByRole('button');

describe('HomeTools', () => {
  it('has a card for each maker, with its name and a line about it', () => {
    render(<HomeTools onAction={vi.fn()} />);
    expect(cards().map((c) => c.getAttribute('aria-label'))).toEqual(['Meme video', 'AI meme', 'Stickers', 'GIF maker', 'Face swap']);
    for (const card of cards()) {
      expect(card.querySelector('.mkr-name')?.textContent).toBe(card.getAttribute('aria-label'));
      // The line is the card's description, read after its name; short enough for one line on the smallest phone.
      const about = document.getElementById(card.getAttribute('aria-describedby') || '');
      expect(about?.textContent?.length).toBeGreaterThan(8);
      expect(about?.textContent?.length).toBeLessThanOrEqual(17);
    }
  });

  it('sticks one of our characters on each, for show only', () => {
    render(<HomeTools onAction={vi.fn()} />);
    for (const card of cards()) {
      const sticker = card.querySelector('.mkr-fig');
      expect(sticker?.getAttribute('aria-hidden')).toBe('true');
      const pictures = [...card.querySelectorAll('img')];
      expect(pictures.length).toBeGreaterThan(0);
      for (const picture of pictures) {
        expect(picture.getAttribute('alt')).toBe('');
        const src = picture.getAttribute('src') || '';
        expect(existsSync(src.replace('./', 'public/')), src).toBe(true);
      }
      expect(card.querySelector('.mkr-chip')).toBeTruthy();
    }
  });

  it('opens a maker at one tap, whichever it is', () => {
    const onAction = vi.fn();
    render(<HomeTools onAction={onAction} />);
    const pairs: [string, string][] = [['Meme video', 'video'], ['AI meme', 'ai'], ['Stickers', 'stickers'], ['GIF maker', 'gif'], ['Face swap', 'faceswap']];
    for (const [name, action] of pairs) {
      fireEvent.click(screen.getByRole('button', { name }), { detail: 1 });
      expect(onAction).toHaveBeenLastCalledWith(action);
    }
    expect(onAction).toHaveBeenCalledTimes(pairs.length);
  });

  it('has no heading of its own, the section named for screen readers', () => {
    render(<HomeTools onAction={vi.fn()} />);
    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.getByRole('region', { name: 'Make your own' })).toBeTruthy();
  });

  it('has four cards in the published app, which has no Face swap', async () => {
    vi.resetModules();
    vi.doMock('../../utils/features', () => ({ FACE_SWAP: false }));
    try {
      const { default: Published } = await import('./HomeTools');
      render(<Published onAction={vi.fn()} />);
      expect(cards().map((c) => c.getAttribute('aria-label'))).toEqual(['Meme video', 'AI meme', 'Stickers', 'GIF maker']);
      // How many there are sets the desktop's one row.
      expect(document.querySelector<HTMLElement>('.mkr-grid')?.style.getPropertyValue('--count')).toBe('4');
    } finally {
      vi.doUnmock('../../utils/features');
      vi.resetModules();
    }
  });
});

describe('HomeTools motion', () => {
  /** Each card's watcher, to bring it into view by hand. */
  function watchers() {
    const seen = new Map<Element, () => void>();
    vi.stubGlobal('IntersectionObserver', class {
      constructor(private readonly tell: (entries: { isIntersecting: boolean }[]) => void) {}
      observe(el: Element) { seen.set(el, () => this.tell([{ isIntersecting: true }])); }
      disconnect() {}
    });
    return seen;
  }

  it('rests until a card comes into view, then plays that card alone', () => {
    const seen = watchers();
    render(<HomeTools onAction={vi.fn()} />);
    expect(document.querySelector('.is-play')).toBeNull();
    const ai = screen.getByRole('button', { name: 'AI meme' });
    act(() => seen.get(ai)!());
    expect([...document.querySelectorAll('.is-play')]).toEqual([ai]);
  });

  it('never plays when motion is reduced or on a low-end phone', () => {
    const seen = watchers();
    document.documentElement.classList.add('no-glass');
    render(<HomeTools onAction={vi.fn()} />);
    expect(seen.size).toBe(0);
    expect(document.querySelector('.is-play')).toBeNull();
  });
});
