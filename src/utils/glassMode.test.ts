// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { glassLevel, applyGlassMode, GLASS_KEY } from './glassMode';

describe('glassLevel', () => {
  it('keeps glass on a capable device, or one that does not say', () => {
    expect(glassLevel({ deviceMemory: 8 })).toBe('full');
    expect(glassLevel({})).toBe('full');
  });

  it('keeps it only on a few surfaces at 4 GB, and nowhere at 2 GB or less', () => {
    expect(glassLevel({ deviceMemory: 4 })).toBe('some');
    expect(glassLevel({ deviceMemory: 2 })).toBe('none');
  });

  it('goes solid when the system asks for less transparency', () => {
    expect(glassLevel({ deviceMemory: 8, reducedTransparency: true })).toBe('none');
    expect(glassLevel({ deviceMemory: 4, reducedTransparency: true })).toBe('none');
  });

  it('lets the saved setting win', () => {
    expect(glassLevel({ deviceMemory: 2, override: 'on' })).toBe('full');
    expect(glassLevel({ deviceMemory: 8, override: 'some' })).toBe('some');
    expect(glassLevel({ deviceMemory: 8, override: 'off' })).toBe('none');
  });
});

describe('applyGlassMode', () => {
  afterEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('no-glass', 'some-glass');
    vi.unstubAllGlobals();
  });

  it('marks <html> no-glass when glass is turned off', () => {
    localStorage.setItem(GLASS_KEY, 'off');
    applyGlassMode();
    expect(document.documentElement.classList.contains('no-glass')).toBe(true);
    expect(document.documentElement.classList.contains('some-glass')).toBe(false);
  });

  it('marks it some-glass too when only a few surfaces keep theirs', () => {
    localStorage.setItem(GLASS_KEY, 'some');
    applyGlassMode();
    expect(document.documentElement.className).toBe('no-glass some-glass');
  });

  it('leaves <html> alone on a capable device', () => {
    applyGlassMode();
    expect(document.documentElement.classList.contains('no-glass')).toBe(false);
  });
});
