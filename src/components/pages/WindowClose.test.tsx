// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import WindowClose from './WindowClose';
import { desktopScreen } from '../ui/desktopScreen.testing';

let phone = () => {};
afterEach(() => {
  cleanup();
  phone();
  phone = () => {};
});

describe('WindowClose', () => {
  it('is nothing on a phone, where the sheet is dragged down', () => {
    const { container } = render(<WindowClose onClose={() => {}} />);
    expect(container.innerHTML).toBe('');
  });

  it('closes the window on a desktop, unless it is busy', () => {
    phone = desktopScreen();
    const onClose = vi.fn();
    const { rerender } = render(<WindowClose onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    rerender(<WindowClose onClose={onClose} disabled />);
    expect((screen.getByRole('button', { name: 'Close' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
