// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act, renderHook } from '@testing-library/react';
import MakerSheet from './MakerSheet';
import AccountSheet from './AccountSheet';
import useSecretTaps from './useSecretTaps';
import { MAKER, feedbackLink, hasSupport, upiLink } from '../data/maker';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// A made-up payee and address, only for these tests.
const withSupport = {
  ...MAKER,
  support: { ...MAKER.support, show: true, upiId: 'test@upi', upiName: 'Test', supportUrl: 'https://example.com/tip' },
};
const withEmail = { ...MAKER, feedbackEmail: 'ideas@example.com' };

describe('Meet the maker', () => {
  it('opens on the fifth quick tap, not on slow ones', () => {
    vi.useFakeTimers();
    const onUnlock = vi.fn();
    const { result } = renderHook(() => useSecretTaps(onUnlock));
    for (let i = 0; i < 4; i++) act(() => result.current.onTap());
    expect(result.current.tap).toBe(4);
    expect(onUnlock).not.toHaveBeenCalled();
    act(() => result.current.onTap());
    expect(onUnlock).toHaveBeenCalledTimes(1);
    expect(result.current.tap).toBe(0);
    // Too slow: each tap starts the count again.
    for (let i = 0; i < 5; i++) {
      act(() => result.current.onTap());
      vi.advanceTimersByTime(1500);
    }
    expect(onUnlock).toHaveBeenCalledTimes(1);
  });

  it('greets as found with confetti and the maker’s photo, or plainly', () => {
    const { unmount } = render(<MakerSheet found onClose={() => {}} />);
    expect(screen.getByRole('dialog', { name: 'You found me! 👀' })).toBeTruthy();
    expect(document.querySelectorAll('.mk-bit').length).toBeGreaterThan(0);
    expect(screen.getByRole('img', { name: 'The maker, in deal-with-it shades' }).getAttribute('src')).toBe('./images/maker/maker.webp');
    expect(document.querySelector('.mk-quote-face')?.getAttribute('alt')).toBe('');
    expect(screen.getByText('Hey! I’m just another software guy who loves memes.')).toBeTruthy();
    expect(screen.getByText('make me laugh', { selector: 'em' })).toBeTruthy();
    expect(document.querySelector('.mk-card')).toBeNull();
    expect(screen.getByText(MAKER.signoff)).toBeTruthy();
    expect(document.querySelector('.mk-free')?.textContent).toBe('It’s 100% free.');
    expect(screen.getByText('100% free', { selector: 'em' })).toBeTruthy();
    expect(document.body.textContent).not.toContain('Jimmy');
    unmount();
    render(<MakerSheet onClose={() => {}} />);
    expect(screen.getByRole('dialog', { name: 'Meet the maker' })).toBeTruthy();
    expect(document.querySelectorAll('.mk-bit').length).toBe(0);
  });

  it('keeps Help keep it free hidden for now', () => {
    expect(MAKER.support.show).toBe(false);
    render(<MakerSheet onClose={() => {}} />);
    expect(screen.queryByText('Help keep it free')).toBeNull();
  });

  it('sends ideas, wishes and complaints to the support address', () => {
    expect(MAKER.feedbackEmail).toBe('support@memelime.com');
    render(<MakerSheet onClose={() => {}} />);
    expect(screen.getByRole('link', { name: /Email me/ }).getAttribute('href')).toBe(feedbackLink('support@memelime.com'));
    expect(screen.getByText('support@memelime.com')).toBeTruthy();
  });

  it('offers email for ideas, wishes and complaints: coming soon until there is an address', () => {
    const { unmount } = render(<MakerSheet onClose={() => {}} maker={{ ...MAKER, feedbackEmail: '' }} />);
    expect(screen.getByText('Ideas, wishes or complaints?')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Email me/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Email me/ }));
    expect(screen.getByText('The email address is coming soon. Thanks for wanting to share!')).toBeTruthy();
    unmount();
    render(<MakerSheet onClose={() => {}} maker={withEmail} />);
    expect(screen.getByRole('link', { name: /Email me/ }).getAttribute('href')).toBe(feedbackLink('ideas@example.com'));
    expect(feedbackLink('ideas@example.com')).toMatch(/^mailto:ideas@example\.com\?subject=MemeLime/);
    expect(screen.getByText('ideas@example.com')).toBeTruthy();
  });

  it('shows donations as coming soon when switched on without details', () => {
    expect(hasSupport({ ...MAKER.support, upiId: '', supportUrl: '' })).toBe(false);
    render(<MakerSheet onClose={() => {}} maker={{ ...MAKER, support: { ...MAKER.support, show: true } }} />);
    expect(screen.getByText('Help keep it free')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '₹99' }));
    expect(screen.getByText('Donations are coming soon. Thanks for wanting to help!')).toBeTruthy();
  });

  it('offers the UPI ID to copy on a computer, and the support page', async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    try {
      render(<MakerSheet onClose={() => {}} maker={withSupport} />);
      expect(screen.getByText('test@upi')).toBeTruthy();
      const copyButtons = screen.getAllByRole('button', { name: /Copy/ });
      fireEvent.click(copyButtons[copyButtons.length - 1]);
      await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith('test@upi'));
      expect(screen.getByRole('link', { name: /Buy me a coffee/ }).getAttribute('href')).toBe('https://example.com/tip');
    } finally {
      delete (navigator as unknown as Record<string, unknown>).clipboard;
    }
  });

  it('offers amounts that open the UPI app on a phone', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(pointer: coarse)', media: q, addEventListener() {}, removeEventListener() {} }));
    render(<MakerSheet onClose={() => {}} maker={withSupport} />);
    const amount = screen.getByRole('link', { name: '₹99' });
    expect(amount.getAttribute('href')).toBe(upiLink(withSupport.support, 99));
    expect(amount.getAttribute('href')).toMatch(/^upi:\/\/pay\?pa=test%40upi&pn=Test&cu=INR&.*am=99$/);
  });

  it('opens from the sign-in sheet: plainly from its foot, found from five taps on its mark', () => {
    const onOpenMaker = vi.fn();
    render(<AccountSheet onClose={() => {}} onOpenMaker={onOpenMaker} />);
    fireEvent.click(screen.getByRole('button', { name: 'Made with love' }));
    expect(onOpenMaker).toHaveBeenLastCalledWith(false);
    const mark = document.querySelector('.acc-mark') as Element;
    for (let i = 0; i < 5; i++) fireEvent.click(mark);
    expect(onOpenMaker).toHaveBeenLastCalledWith(true);
  });

  it('closes on Escape', () => {
    const onClose = vi.fn();
    render(<MakerSheet onClose={onClose} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});
