// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { Flame } from 'lucide-react';
import { afterEach, describe, expect, it } from 'vitest';
import CategoryChips from './CategoryChips';

describe('CategoryChips', () => {
  afterEach(cleanup);

  it('draws a chip\'s icon, hidden from screen readers, and keeps a chip without one plain', () => {
    render(
      <CategoryChips
        items={[{ id: 'hot', label: 'Trending', icon: Flame }, { id: 'desi', label: 'Desi' }]}
        selected="hot"
        onSelect={() => {}}
        label="Categories"
      />,
    );
    const hot = screen.getByRole('tab', { name: 'Trending' });
    expect(hot.className).toContain('ex-chip--icon');
    expect(hot.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    const desi = screen.getByRole('tab', { name: 'Desi' });
    expect(desi.className).not.toContain('ex-chip--icon');
    expect(desi.querySelector('svg')).toBeNull();
  });
});
