// @vitest-environment jsdom
// The sign-in sheet with MemeLime accounts stood in for (services/backend/auth is mocked: no network).
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within, waitFor } from '@testing-library/react';
import type { ComponentType } from 'react';

const auth = vi.hoisted(() => ({
  googleSignInAvailable: vi.fn(() => true),
  signInWithGoogle: vi.fn(async () => {}),
  signOut: vi.fn(async () => {}),
  deleteAccount: vi.fn(async () => {}),
}));
vi.mock('../services/backend/auth', () => auth);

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
  auth.signInWithGoogle.mockReset().mockResolvedValue(undefined);
  auth.signOut.mockReset().mockImplementation(async () => profiles.signOutLocally());
  auth.deleteAccount.mockReset().mockImplementation(async () => profiles.signOutLocally());
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('AccountSheet', () => {
  it('signs in with Google; Apple and email are coming soon, and there is no password form', () => {
    render(<AccountSheet onClose={() => {}} />);
    expect(screen.getByRole('dialog', { name: 'Sign in to MemeLime' })).toBeTruthy();
    expect(screen.getByText('For now, your saves stay on this device.')).toBeTruthy();
    const google = screen.getByRole('button', { name: /Continue with Google/ }) as HTMLButtonElement;
    expect(google.disabled).toBe(false);
    expect(google.textContent).not.toContain('Soon');
    for (const name of [/Continue with Apple/, /Continue with email/]) {
      const button = screen.getByRole('button', { name }) as HTMLButtonElement;
      expect(button.disabled).toBe(true);
      expect(button.textContent).toContain('Soon');
    }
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
