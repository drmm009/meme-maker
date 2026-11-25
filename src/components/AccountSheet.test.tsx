// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import AccountSheet from './AccountSheet';
import StudioAccountCard from './StudioAccountCard';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('AccountSheet', () => {
  it('signs in with an email and password, kept on this device, and signs out', () => {
    render(
      <>
        <StudioAccountCard onSignIn={() => {}} />
        <AccountSheet onClose={() => {}} />
      </>
    );
    expect(screen.getByRole('dialog', { name: 'Sign in to Meme Studio' })).toBeTruthy();
    expect(screen.getByText('For now, your saves stay on this device.')).toBeTruthy();
    const signIn = screen.getByRole('button', { name: 'Sign In' }) as HTMLButtonElement;
    expect(signIn.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'not-an-email' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
    expect(signIn.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'sam@example.com' } });
    expect(signIn.disabled).toBe(false);
    fireEvent.click(signIn);

    const profile = screen.getByRole('dialog', { name: 'sam' });
    expect(within(profile).getByText('sam@example.com')).toBeTruthy();
    // No password is kept.
    expect(localStorage.getItem('meme_studio_profile')).not.toContain('secret');
    // My Studio's card greets the user too.
    const card = screen.getByRole('region', { name: 'Account' });
    expect(within(card).getByText('sam@example.com')).toBeTruthy();
    expect(within(card).getByRole('button', { name: 'Account' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));
    expect(screen.getByRole('dialog', { name: 'Sign in to Meme Studio' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy();
  });

  it('shows Google and Apple as coming soon', () => {
    render(<AccountSheet onClose={() => {}} />);
    for (const name of [/Continue with Google/, /Continue with Apple/]) {
      const button = screen.getByRole('button', { name }) as HTMLButtonElement;
      expect(button.disabled).toBe(true);
      expect(button.textContent).toContain('Soon');
    }
  });

  it('shows and hides the password', () => {
    render(<AccountSheet onClose={() => {}} />);
    const password = screen.getByLabelText('Password') as HTMLInputElement;
    expect(password.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password.type).toBe('text');
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password.type).toBe('password');
  });

  it('closes on Escape or a tap outside, and opens Credits', () => {
    const onClose = vi.fn();
    const onOpenCredits = vi.fn();
    render(<AccountSheet onClose={onClose} onOpenCredits={onOpenCredits} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    const sheet = screen.getByRole('dialog');
    fireEvent.click(sheet);
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(sheet.parentElement as HTMLElement);
    expect(onClose).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole('button', { name: /Credits & licences/ }));
    expect(onOpenCredits).toHaveBeenCalled();
  });
});
