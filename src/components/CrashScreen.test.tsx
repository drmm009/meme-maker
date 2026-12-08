// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import CrashScreen from './CrashScreen';

const Broken = () => {
  throw new Error('boom');
};

describe('CrashScreen', () => {
  it('shows the app, and a way back when the app breaks', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender, unmount } = render(<CrashScreen><p>app</p></CrashScreen>);
    expect(screen.getByText('app')).toBeTruthy();
    rerender(<CrashScreen><Broken /></CrashScreen>);
    expect(screen.getByRole('alert').textContent).toContain('Something went wrong');
    expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Go to Home' })).toBeTruthy();
    unmount();
    quiet.mockRestore();
  });
});
