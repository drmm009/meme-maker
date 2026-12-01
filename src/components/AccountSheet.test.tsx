// @vitest-environment jsdom
// The sign-in sheet with MemeLime accounts stood in for (services/backend/auth is mocked: no network).
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within, waitFor } from '@testing-library/react';
import type { ComponentType } from 'react';

const auth = vi.hoisted(() => ({
  googleSignInAvailable: vi.fn(() => true),
  emailSignInAvailable: vi.fn(() => true),
  looksLikeEmail: (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim()),
  sendEmailCode: vi.fn(async (_email: string) => {}),
  verifyEmailCode: vi.fn(async (_email: string, _code: string) => {}),
  signInWithGoogle: vi.fn(async () => {}),
  signOut: vi.fn(async () => {}),
  deleteAccount: vi.fn(async () => {}),
}));
vi.mock('../services/backend/auth', () => auth);

// The bot check (Cloudflare Turnstile), stood in for: off unless a test turns it on.
const captcha = vi.hoisted(() => ({ needed: false, token: '', failed: false, reset: vi.fn() }));
vi.mock('../services/backend/turnstile', () => ({
  useTurnstile: () => ({ ref: { current: null }, ...captcha }),
}));

type SheetProps = { onClose: () => void; onOpenCredits?: () => void; notice?: string };
let AccountSheet: ComponentType<SheetProps>;
let StudioAccountCard: ComponentType<{ onSignIn: () => void }>;
let profiles: typeof import('../utils/localProfile');

beforeEach(async () => {
  // Other test files load the real sheet and auth module; take fresh copies that see the mock.
  vi.resetModules();
  AccountSheet = (await import('./AccountSheet')).default;
  StudioAccountCard = (await import('./StudioAccountCard')).default;
  profiles = await import('../utils/localProfile');
  auth.googleSignInAvailable.mockReturnValue(true);
  auth.emailSignInAvailable.mockReturnValue(true);
  Object.assign(captcha, { needed: false, token: '', failed: false });
  captcha.reset.mockReset();
  auth.sendEmailCode.mockReset().mockResolvedValue(undefined);
  auth.verifyEmailCode.mockReset().mockImplementation(async (email: string) => {
    profiles.setAccountProfile({ email, name: email.split('@')[0] });
  });
  auth.signInWithGoogle.mockReset().mockResolvedValue(undefined);
  auth.signOut.mockReset().mockImplementation(async () => profiles.signOutLocally());
  auth.deleteAccount.mockReset().mockImplementation(async () => profiles.signOutLocally());
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('AccountSheet', () => {
  it('signs in with a code by email: email, Send Code, then six digits sign in', async () => {
    render(<AccountSheet onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Continue with email/ }));
    const send = screen.getByRole('button', { name: 'Send Code' }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'not-an-email' } });
    expect(send.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: ' sam@example.com ' } });
    fireEvent.click(send);
    expect(auth.sendEmailCode).toHaveBeenCalledWith('sam@example.com', undefined);

    expect(await screen.findByRole('dialog', { name: 'Check your email' })).toBeTruthy();
    expect(screen.getByText('sam@example.com')).toBeTruthy();
    expect((screen.getByRole('button', { name: /Send a new code in 60s/ }) as HTMLButtonElement).disabled).toBe(true);
    // Digits only, and it signs in once all six are in.
    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '12a-34' } });
    expect((screen.getByLabelText('6-digit code') as HTMLInputElement).value).toBe('1234');
    expect(auth.verifyEmailCode).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '123456' } });
    expect(auth.verifyEmailCode).toHaveBeenCalledWith('sam@example.com', '123456');
    expect(await screen.findByRole('dialog', { name: 'sam' })).toBeTruthy();
  });

  it('says what went wrong with a code, and lets you start over with another email', async () => {
    auth.verifyEmailCode.mockRejectedValue(new Error("That code isn't right or has expired. Check it, or send a new one."));
    render(<AccountSheet onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Continue with email/ }));
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'sam@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send Code' }));
    fireEvent.change(await screen.findByLabelText('6-digit code'), { target: { value: '999999' } });
    expect((await screen.findByRole('alert')).textContent).toMatch(/isn't right or has expired/);
    expect((screen.getByLabelText('6-digit code') as HTMLInputElement).value).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Use a different email' }));
    expect(screen.getByLabelText('Email')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Other ways to sign in' }));
    expect(screen.getByRole('button', { name: /Continue with Google/ })).toBeTruthy();
  });

  it('waits for the bot check, sends its token with the email, then asks for a fresh one', async () => {
    captcha.needed = true;
    const { rerender } = render(<AccountSheet onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Continue with email/ }));
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'sam@example.com' } });
    expect((screen.getByRole('button', { name: 'Send Code' }) as HTMLButtonElement).disabled).toBe(true);
    captcha.token = 'turnstile-token';
    rerender(<AccountSheet onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Send Code' }));
    expect(auth.sendEmailCode).toHaveBeenCalledWith('sam@example.com', 'turnstile-token');
    expect(await screen.findByRole('dialog', { name: 'Check your email' })).toBeTruthy();
    expect(captcha.reset).toHaveBeenCalledTimes(1);
  });

  it('says so when the bot check cannot run', () => {
    Object.assign(captcha, { needed: true, failed: true });
    render(<AccountSheet onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Continue with email/ }));
    expect(screen.getByRole('alert').textContent).toMatch(/not a robot/);
  });

  it('shows why a code could not be sent', async () => {
    auth.sendEmailCode.mockRejectedValue(new Error('Too many codes asked for. Please wait a minute, then try again.'));
    render(<AccountSheet onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Continue with email/ }));
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'sam@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send Code' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Too many codes/);
    expect(screen.getByLabelText('Email')).toBeTruthy();
  });

  it('signs in with Google; Apple is coming soon, and there is no password form', () => {
    render(<AccountSheet onClose={() => {}} />);
    expect(screen.getByRole('dialog', { name: 'Sign in to MemeLime' })).toBeTruthy();
    expect(screen.getByText('For now, your saves stay on this device.')).toBeTruthy();
    const google = screen.getByRole('button', { name: /Continue with Google/ }) as HTMLButtonElement;
    expect(google.disabled).toBe(false);
    expect(google.textContent).not.toContain('Soon');
    const apple = screen.getByRole('button', { name: /Continue with Apple/ }) as HTMLButtonElement;
    expect(apple.disabled).toBe(true);
    expect(apple.textContent).toContain('Soon');
    expect((screen.getByRole('button', { name: /Continue with email/ }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.queryByLabelText('Password')).toBeNull();

    fireEvent.click(google);
    expect(auth.signInWithGoogle).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Opening Google/ })).toBeTruthy();
  });

  it('shows Google as coming soon where it cannot work (no backend, or the Android app)', () => {
    auth.googleSignInAvailable.mockReturnValue(false);
    render(<AccountSheet onClose={() => {}} />);
    const google = screen.getByRole('button', { name: /Continue with Google/ }) as HTMLButtonElement;
    expect(google.disabled).toBe(true);
    expect(google.textContent).toContain('Soon');
  });

  it('says so when Google sign-in cannot open, and shows a problem it was opened with', async () => {
    auth.signInWithGoogle.mockRejectedValue(new Error('offline'));
    render(<AccountSheet onClose={() => {}} notice="Access denied" />);
    expect(screen.getByRole('alert').textContent).toBe('Access denied');
    fireEvent.click(screen.getByRole('button', { name: /Continue with Google/ }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Couldn't open Google sign-in/));
    expect((screen.getByRole('button', { name: /Continue with Google/ }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('shows the signed-in account, here and on My Studio, and signs out', async () => {
    profiles.setAccountProfile({ email: 'sam@example.com', name: 'Sam Lee' });
    render(
      <>
        <StudioAccountCard onSignIn={() => {}} />
        <AccountSheet onClose={() => {}} />
      </>
    );
    const sheet = screen.getByRole('dialog', { name: 'Sam Lee' });
    expect(within(sheet).getByText('sam@example.com')).toBeTruthy();
    const card = screen.getByRole('region', { name: 'Account' });
    expect(within(card).getByText('sam@example.com')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));
    expect(auth.signOut).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('dialog', { name: 'Sign in to MemeLime' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy();
  });

  it('deletes the account only after asking, and can be talked out of it', async () => {
    profiles.setAccountProfile({ email: 'sam@example.com', name: 'Sam' });
    render(<AccountSheet onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));
    expect(auth.deleteAccount).not.toHaveBeenCalled();
    const ask = screen.getByRole('group', { name: 'Delete your MemeLime account?' });
    fireEvent.click(within(ask).getByRole('button', { name: 'Keep Account' }));
    expect(screen.queryByRole('group')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete Account' }));
    expect(auth.deleteAccount).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('dialog', { name: 'Sign in to MemeLime' })).toBeTruthy();
  });

  it('keeps the account and says why when deleting fails', async () => {
    auth.deleteAccount.mockRejectedValue(new Error('Please sign in again first.'));
    profiles.setAccountProfile({ email: 'sam@example.com', name: 'Sam' });
    render(<AccountSheet onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete Account' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Please sign in again first.');
    expect(screen.getByRole('dialog', { name: 'Sam' })).toBeTruthy();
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
