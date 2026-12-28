import { describe, expect, it } from 'vitest';
import { appHeightFix, screenHeight, screenWidth } from './standaloneViewport';

describe('standaloneViewport', () => {
  it('computes orientation-aware full screen dimensions', () => {
    expect(screenHeight(393, 852, false)).toBe(852);
    expect(screenWidth(393, 852, false)).toBe(393);
    expect(screenHeight(393, 852, true)).toBe(393);
    expect(screenWidth(393, 852, true)).toBe(852);
  });

  it('returns the full screen height when an iPhone standalone app reports a short viewport', () => {
    expect(appHeightFix({ standalone: true, innerWidth: 393, innerHeight: 793, screenW: 393, screenH: 852 })).toBe(852);
    expect(appHeightFix({ standalone: true, innerWidth: 393, innerHeight: 759, screenW: 393, screenH: 852 })).toBe(852);
    expect(appHeightFix({ standalone: true, innerWidth: 852, innerHeight: 372, screenW: 393, screenH: 852 })).toBe(393);
  });

  it('returns null in Safari browser mode, when viewport already fills screen, or in split-screen windows', () => {
    expect(appHeightFix({ standalone: false, innerWidth: 393, innerHeight: 700, screenW: 393, screenH: 852 })).toBeNull();
    expect(appHeightFix({ standalone: true, innerWidth: 393, innerHeight: 852, screenW: 393, screenH: 852 })).toBeNull();
    expect(appHeightFix({ standalone: true, innerWidth: 507, innerHeight: 1024, screenW: 1024, screenH: 1366 })).toBeNull();
  });
});
