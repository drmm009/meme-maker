// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { keepSaves } from './keepSaves';

const persist = vi.fn(async () => true);
const persisted = vi.fn(async () => false);

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
  persist.mockClear();
  Object.defineProperty(navigator, 'storage', { configurable: true, value: { persist, persisted } });
});
afterEach(() => {
  Reflect.deleteProperty(navigator, 'storage');
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('keepSaves', () => {
  it('asks the browser to keep the saves, and tells a guest once', async () => {
    keepSaves('meme');
    await vi.waitFor(() => expect(persist).toHaveBeenCalledTimes(1));
    expect(document.body.textContent).toContain('Saved on this device only');
    document.body.innerHTML = '';
    keepSaves('meme');
    expect(document.body.textContent).toBe('');
  });

  it('says nothing to someone signed in, and asks nothing when already kept', async () => {
    persisted.mockResolvedValueOnce(true);
    keepSaves('meme', true);
    await Promise.resolve();
    await Promise.resolve();
    expect(persist).not.toHaveBeenCalled();
    expect(document.body.textContent).toBe('');
  });
});
