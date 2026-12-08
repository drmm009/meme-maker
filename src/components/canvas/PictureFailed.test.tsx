// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import PictureFailed from './PictureFailed';

describe('PictureFailed', () => {
  it('tries again on a tap, and by itself once back online', () => {
    const onRetry = vi.fn();
    const { unmount } = render(<PictureFailed onRetry={onRetry} />);
    expect(screen.getByRole('alert').textContent).toContain("didn't load");
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    window.dispatchEvent(new Event('online'));
    expect(onRetry).toHaveBeenCalledTimes(2);
    unmount();
  });
});
