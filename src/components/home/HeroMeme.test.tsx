// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { act, render, cleanup } from '@testing-library/react';
import HeroMeme, { FIRST_LETTER_MS } from './HeroMeme';
import { HERO_MEMES } from './heroMemes';
import { HOLD_MS } from './useHeroTurn';
import { REMIX_MEMES } from '../../data/remixMemes';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const STEP = 8;
/** Time going by in small steps, as each letter's timer starts only once the last one shows. */
const wait = (ms: number) => {
  for (let t = 0; t < ms; t += STEP) act(() => void vi.advanceTimersByTime(STEP));
};

const shots = (container: HTMLElement) =>
  [...container.querySelectorAll('.hm-shot')].map((shot) => ({
    className: shot.className,
    caption: shot.querySelector('.hm-caption')?.textContent,
    typed: shot.querySelector('.hm-typed')?.textContent,
  }));

describe('HeroMeme', () => {
  it('types the caption once its box is up, the words to come already in their place', () => {
    const { container } = render(<HeroMeme turn={0} />);
    const { caption } = HERO_MEMES[0];
    wait(FIRST_LETTER_MS - STEP);
    expect(shots(container)[0]).toEqual({ className: 'hm-shot is-on', caption, typed: '' });
    wait(STEP);
    expect(shots(container)[0].typed).toBe(caption.slice(0, 1));
    wait(200);
    const { typed } = shots(container)[0];
    expect(typed!.length).toBeGreaterThan(2);
    expect(caption.startsWith(typed!)).toBe(true);
    expect(shots(container)[0].caption).toBe(caption);
  });

  it('has every caption typed with two seconds left to read it', () => {
    HERO_MEMES.forEach(({ caption }, i) => {
      const { container, unmount } = render(<HeroMeme turn={i + HERO_MEMES.length} />);
      wait(HOLD_MS - 2000);
      expect(shots(container)[i].typed).toBe(caption);
      expect(container.querySelector('.is-on .hm-typed')?.classList.contains('is-done')).toBe(true);
      unmount();
    });
  });

  it('brings the next meme on each turn, the last one leaving with its words, and goes round', () => {
    const { container, rerender } = render(<HeroMeme turn={0} />);
    wait(HOLD_MS);
    rerender(<HeroMeme turn={1} />);
    expect(shots(container)).toEqual([
      { className: 'hm-shot is-off', caption: HERO_MEMES[0].caption, typed: HERO_MEMES[0].caption },
      { className: 'hm-shot is-on', caption: HERO_MEMES[1].caption, typed: '' },
      { className: 'hm-shot', caption: undefined, typed: undefined },
      { className: 'hm-shot', caption: undefined, typed: undefined },
    ]);
    rerender(<HeroMeme turn={4} />);
    expect(shots(container)[0]).toEqual({ className: 'hm-shot is-on', caption: HERO_MEMES[0].caption, typed: '' });
    expect(shots(container)[3].className).toBe('hm-shot is-off');
  });

  it('is finished and still from the start when the system asks for less motion', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: /reduced-motion/.test(query), addEventListener() {}, removeEventListener() {} }));
    const { container } = render(<HeroMeme turn={0} />);
    expect(container.querySelector('.hm')?.className).toBe('hm');
    expect(container.querySelector('.hm-caption')?.firstElementChild?.textContent).toBe(HERO_MEMES[0].caption);
    expect(container.querySelector('.hm-to-come')?.textContent).toBe('');
    // No caret either: that is .hm-typed's.
    expect(container.querySelector('.hm-typed')).toBeNull();
  });

  it('is decoration, hidden from screen readers', () => {
    const { container } = render(<HeroMeme turn={0} />);
    expect(container.querySelector('.hm')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('captions its memes as the Remix row does', () => {
    const captions = REMIX_MEMES.flatMap((meme) => meme.captions.map((c) => c.text));
    for (const meme of HERO_MEMES) expect(captions).toContain(meme.caption);
  });
});
