// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { wantsSolidSurfaces, applyGlassMode, GLASS_KEY } from './glassMode';

describe('wantsSolidSurfaces', () => {
  it('keeps glass on a capable device, or one that does not say', () => {
    expect(wantsSolidSurfaces({ deviceMemory: 8 })).toBe(false);
    expect(wantsSolidSurfaces({})).toBe(false);
  });

  it('goes solid at 4 GB or less, or when the system asks for less transparency', () => {
    expect(wantsSolidSurfaces({ deviceMemory: 4 })).toBe(true);
    expect(wantsSolidSurfaces({ deviceMemory: 2 })).toBe(true);
    expect(wantsSolidSurfaces({ deviceMemory: 8, reducedTransparency: true })).toBe(true);
  });

  it('lets the saved setting win', () => {
    expect(wantsSolidSurfaces({ deviceMemory: 2, override: 'on' })).toBe(false);
    expect(wantsSolidSurfaces({ deviceMemory: 8, override: 'off' })).toBe(true);
  });
});

describe('applyGlassMode', () => {
  afterEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('no-glass');
    vi.unstubAllGlobals();
  });

  it('marks <html> no-glass when glass is turned off', () => {
    localStorage.setItem(GLASS_KEY, 'off');
    applyGlassMode();
    expect(document.documentElement.classList.contains('no-glass')).toBe(true);
  });

  it('leaves <html> alone on a capable device', () => {
    applyGlassMode();
    expect(document.documentElement.classList.contains('no-glass')).toBe(false);
  });
});
