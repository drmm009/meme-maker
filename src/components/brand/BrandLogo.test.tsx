// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import BrandLogo from './BrandLogo';
import { PIECES } from './limeGeometry';

afterEach(cleanup);

describe('BrandLogo', () => {
  it('names the app as the page heading', () => {
    render(<BrandLogo />);
    expect(screen.getByRole('heading', { level: 1, name: 'MemeLime' })).toBeTruthy();
  });

  it('draws the whole slice: rind, pith and flesh for each of its pieces', () => {
    const { container } = render(<BrandLogo />);
    const svg = container.querySelector('.brand-logo-mark svg');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    // Rind, pith, flesh and segment lines: one path each per piece, then the segments' edges and juice.
    expect(svg?.querySelectorAll('path')).toHaveLength(PIECES * 4 + 2);
  });

  it('paints the pith from --slice-pith (white on the light theme), black by default', () => {
    const { container } = render(<BrandLogo />);
    const fills = [...container.querySelectorAll('.brand-logo-mark svg g')].map((g) => (g as SVGGElement).style.fill);
    expect(fills).toContain('var(--slice-pith, #0b1220)');
  });

  it('passes a tap on the slice on, for Meet the maker, and wears its wiggle', () => {
    const onMarkClick = vi.fn();
    const { container } = render(<BrandLogo onMarkClick={onMarkClick} markClassName="mk-tap-2" />);
    const mark = container.querySelector('.brand-logo-mark') as HTMLElement;
    expect(mark.classList.contains('mk-tap-2')).toBe(true);
    fireEvent.click(mark);
    expect(onMarkClick).toHaveBeenCalledTimes(1);
  });
});
