// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import PageLoader from './PageLoader';
import type { PageLoaderLayout } from './PageLoader';

afterEach(() => cleanup());

describe('PageLoader', () => {
  it('shows the page title at once and says it is loading', () => {
    render(<PageLoader title="Explore" layout="explore" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Explore' })).toBeTruthy();
    expect(screen.getByRole('status', { name: 'Loading Explore' })).toBeTruthy();
  });

  it('draws an outline of each page, hidden from screen readers', () => {
    for (const layout of ['explore', 'studio', 'builder'] as PageLoaderLayout[]) {
      const { container, unmount } = render(<PageLoader title="Page" layout={layout} />);
      const parts = [...container.querySelectorAll('.pl-outline')];
      expect(parts.map((part) => part.getAttribute('aria-hidden'))).toEqual(['true', 'true']);
      for (const part of parts) expect(part.querySelectorAll('.pl-bone').length).toBeGreaterThan(1);
      unmount();
    }
  });
});
