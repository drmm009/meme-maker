// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import BrandLogo from './BrandLogo';
import { PIECES } from './limeGeometry';

afterEach(cleanup);

describe('BrandLogo', () => {
  it('names the app without rendering a page heading in the header logo', () => {
    const { container } = render(<BrandLogo />);
    expect(screen.queryByRole('heading')).toBeNull();
    expect(container.querySelector('.brand-wordmark')?.textContent).toBe('memelime');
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

  it('puts the slice first, before the wordmark, so the words draw over the half they overlap', () => {
    const { container } = render(<BrandLogo />);
    const logo = container.querySelector('.brand-logo') as HTMLElement;
    expect(logo.firstElementChild?.classList.contains('brand-logo-mark')).toBe(true);
    expect(logo.lastElementChild?.classList.contains('brand-wordmark')).toBe(true);
  });

  it('passes a tap on the logo (words or slice) on, for Meet the maker, and the slice wears its wiggle', () => {
    const onTap = vi.fn();
    const { container } = render(<BrandLogo onTap={onTap} markClassName="mk-tap-2" />);
    const mark = container.querySelector('.brand-logo-mark') as HTMLElement;
    expect(mark.classList.contains('mk-tap-2')).toBe(true);
    fireEvent.click(mark);
    fireEvent.click(container.querySelector('.brand-wordmark')!);
    expect(onTap).toHaveBeenCalledTimes(2);
  });
});
