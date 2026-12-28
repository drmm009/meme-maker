import { describe, expect, it } from 'vitest';
import { appHeightFix, screenHeight, screenWidth } from './standaloneViewport';

describe('standaloneViewport', () => {
  it('computes orientation-aware full screen dimensions', () => {
    expect(screenHeight(393, 852, false)).toBe(852);
    expect(screenWidth(393, 852, false)).toBe(393);
    expect(screenHeight(393, 852, true)).toBe(393);
    expect(screenWidth(393, 852, true)).toBe(852);
  });

  it('always returns full screen height for full-width iOS standalone apps (even when innerHeight lies)', () => {
    expect(appHeightFix({ standalone: true, innerWidth: 393, innerHeight: 793, screenW: 393, screenH: 852 })).toBe(852);
    expect(appHeightFix({ standalone: true, innerWidth: 402, innerHeight: 812, screenW: 402, screenH: 874 })).toBe(874);
    expect(appHeightFix({ standalone: true, innerWidth: 402, innerHeight: 874, screenW: 402, screenH: 874 })).toBe(874);
    expect(appHeightFix({ standalone: true, innerWidth: 852, innerHeight: 372, screenW: 393, screenH: 852 })).toBe(393);
  });

  it('returns null in Safari browser mode or in split-screen windows', () => {
    expect(appHeightFix({ standalone: false, innerWidth: 393, innerHeight: 700, screenW: 393, screenH: 852 })).toBeNull();
    expect(appHeightFix({ standalone: true, innerWidth: 507, innerHeight: 1024, screenW: 1024, screenH: 1366 })).toBeNull();
  });
});
