// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, act } from '@testing-library/react';
import { createRef } from 'react';
import HeroHeadline from './HeroHeadline';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** An IntersectionObserver that says its element is on screen at once. */
function stubOnScreen() {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(private cb: (entries: Array<{ isIntersecting: boolean }>) => void) {}
      observe() {
        this.cb([{ isIntersecting: true }]);
      }
      disconnect() {}
    },
  );
}

describe('HeroHeadline', () => {
  it('shows the first headline, its pill over its title, the others hidden', () => {
    const banner = createRef<HTMLDivElement>();
    const { container } = render(<HeroHeadline id="t" banner={banner} />);
    expect(screen.getByRole('heading', { name: 'Meme anything in seconds.' }).id).toBe('t');
    expect(screen.getByText('100% free app')).toBeTruthy();
    const slides = container.querySelectorAll('.hb-slide');
    expect(slides).toHaveLength(2);
    expect(slides[1].getAttribute('aria-hidden')).toBe('true');
    expect(slides[1].textContent).toContain('No sign-up required');
    expect(container.querySelector('.hb-head')?.classList.contains('is-turning')).toBe(false);
  });

  it('takes turns in a loop while on screen, the next one up as the last leaves', () => {
    vi.useFakeTimers();
    stubOnScreen();
    const banner = { current: document.createElement('div') };
    const { container } = render(<HeroHeadline id="t" banner={banner} />);
    act(() => {
      vi.advanceTimersByTime(4200);
    });
    expect(screen.getByRole('heading', { name: 'Cook memes that slap. No cap.' }).id).toBe('t');
    const slides = container.querySelectorAll('.hb-slide');
    expect(slides[0].className).toBe('hb-slide is-off');
    expect(slides[1].className).toBe('hb-slide is-on');
    expect(container.querySelector('.hb-head')?.classList.contains('is-turning')).toBe(true);
    act(() => {
      vi.advanceTimersByTime(4200);
    });
    expect(screen.getByRole('heading', { name: 'Meme anything in seconds.' })).toBeTruthy();
  });
});
