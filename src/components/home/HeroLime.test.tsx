// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import HeroLime from './HeroLime';

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove('no-glass');
});

describe('HeroLime', () => {
  it('lays the templates in the lime as a mosaic, hidden from screen readers', () => {
    const { container } = render(<HeroLime />);
    expect(container.querySelector('.hr-stage')?.getAttribute('aria-hidden')).toBe('true');
    const mosaic = container.querySelector('.hl-body > svg.hl-lime > .hl-mosaic');
    expect(mosaic?.getAttribute('clip-path')).toMatch(/^url\(#/);
    const pictures = Array.from(mosaic?.querySelectorAll('image') ?? []).map((i) => i.getAttribute('href'));
    expect(pictures.length).toBeGreaterThan(40);
    for (const href of pictures) expect(href).toMatch(/^(\.\/images\/|https:\/\/i\.imgflip\.com\/)/);
    // They have no turn of their own: they turn with the slice, the whole svg turning as one (heroBento.css).
    for (const el of mosaic?.querySelectorAll<SVGElement>('svg, g') ?? []) expect(el.style.transform).toBe('');
  });

  it("cuts the lime's shape over them: only its lines, no colored rind, rim or juice", () => {
    const { container } = render(<HeroLime />);
    const lines = container.querySelectorAll('svg.hl-lime > path');
    expect(lines).toHaveLength(1);
    expect(lines[0].getAttribute('class')).toBe('hl-lines');
    expect(lines[0].getAttribute('fill-rule')).toBe('evenodd');
    // Its round and the eight wedges cut out of it.
    expect(lines[0].getAttribute('d')?.match(/M/g)).toHaveLength(1 + 8);
    expect(container.querySelector('.hl-turn, .hl-spin, .hl-float, .hr-pull, button')).toBeNull();
  });

  it('waits paused until on screen', () => {
    const { container } = render(<HeroLime />);
    // No IntersectionObserver here, so it never comes on screen.
    const stage = container.querySelector('.hr-stage') as HTMLElement;
    expect(stage.classList.contains('is-paused')).toBe(true);
    expect(stage.style.getPropertyValue('--lime-turn')).toBe('48s');
  });
});
