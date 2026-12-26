// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import HeroHeadline from './HeroHeadline';

afterEach(cleanup);

const classes = (container: HTMLElement) => [...container.querySelectorAll('.hb-title')].map((t) => t.className);

describe('HeroHeadline', () => {
  it('starts with the first title showing, still, and the other hidden from screen readers', () => {
    const { container } = render(<HeroHeadline id="t" turn={0} />);
    expect(screen.getByRole('heading', { name: 'Meme anything in seconds.' }).id).toBe('t');
    expect(screen.queryByRole('heading', { name: 'Cook memes that slap. No cap.' })).toBeNull();
    expect(classes(container)).toEqual(['hb-title is-on', 'hb-title']);
    expect(container.querySelector('.hb-head')?.classList.contains('is-turning')).toBe(false);
  });

  it('takes turns, the next one up as the last leaves, and goes round', () => {
    const { container, rerender } = render(<HeroHeadline id="t" turn={1} />);
    expect(screen.getByRole('heading', { name: 'Cook memes that slap. No cap.' }).id).toBe('t');
    expect(classes(container)).toEqual(['hb-title is-off', 'hb-title is-on']);
    expect(container.querySelector('.hb-head')?.classList.contains('is-turning')).toBe(true);
    rerender(<HeroHeadline id="t" turn={2} />);
    expect(screen.getByRole('heading', { name: 'Meme anything in seconds.' }).id).toBe('t');
    expect(classes(container)).toEqual(['hb-title is-on', 'hb-title is-off']);
  });
});
