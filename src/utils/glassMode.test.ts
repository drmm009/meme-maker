// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { glassLevel, applyGlassMode, GLASS_KEY } from './glassMode';

describe('glassLevel', () => {
  it('keeps glass on a capable device, or one that does not say', () => {
    expect(glassLevel({ deviceMemory: 8 })).toBe('full');
    expect(glassLevel({})).toBe('full');
  });

  it('keeps it only on the bars at 4 GB, and nowhere at 2 GB or less', () => {
    expect(glassLevel({ deviceMemory: 4 })).toBe('bars');
    expect(glassLevel({ deviceMemory: 2 })).toBe('none');
  });

  it('goes solid when the system asks for less transparency', () => {
    expect(glassLevel({ deviceMemory: 8, reducedTransparency: true })).toBe('none');
    expect(glassLevel({ deviceMemory: 4, reducedTransparency: true })).toBe('none');
  });

  it('lets the saved setting win', () => {
    expect(glassLevel({ deviceMemory: 2, override: 'on' })).toBe('full');
    expect(glassLevel({ deviceMemory: 8, override: 'bars' })).toBe('bars');
    expect(glassLevel({ deviceMemory: 8, override: 'off' })).toBe('none');
  });
});

describe('applyGlassMode', () => {
  afterEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('no-glass', 'glass-bars');
    vi.unstubAllGlobals();
  });

  it('marks <html> no-glass when glass is turned off', () => {
    localStorage.setItem(GLASS_KEY, 'off');
    applyGlassMode();
    expect(document.documentElement.classList.contains('no-glass')).toBe(true);
    expect(document.documentElement.classList.contains('glass-bars')).toBe(false);
  });

  it('marks it glass-bars too when only the bars keep theirs', () => {
    localStorage.setItem(GLASS_KEY, 'bars');
    applyGlassMode();
    expect(document.documentElement.className).toBe('no-glass glass-bars');
  });

  it('leaves <html> alone on a capable device', () => {
    applyGlassMode();
    expect(document.documentElement.classList.contains('no-glass')).toBe(false);
  });
});
