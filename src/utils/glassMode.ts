// Frosted glass (CSS backdrop-filter) is drawn again by the graphics chip every frame anything behind
// it moves. A low-end phone pays for that in scrolling and battery, so on one the app swaps glass for
// solid surfaces: `html.no-glass`, styled in src/styles/noGlass.css.
//
// How much glass a device gets:
//   full  all of it;
//   bars  only the top panel and the floating bar (`html.no-glass.glass-bars`): the device reports
//         4 GB of memory, which phones with 4 to 6 GB do;
//   none  it reports 2 GB or less, or the user asked their system for less transparency.
// Chrome and Android's WebView report their memory; Safari doesn't, and iPhones keep the glass.
// localStorage `meme_glass_mode` set to 'on', 'bars' or 'off' overrides it, for testing.

export const GLASS_KEY = 'meme_glass_mode';

export interface GlassSignals {
  override?: string | null;
  reducedTransparency?: boolean;
  deviceMemory?: number;
}

export type GlassLevel = 'full' | 'bars' | 'none';

export function glassLevel({ override, reducedTransparency, deviceMemory }: GlassSignals): GlassLevel {
  if (override === 'on') return 'full';
  if (override === 'bars') return 'bars';
  if (override === 'off' || reducedTransparency) return 'none';
  if (!deviceMemory || deviceMemory > 4) return 'full';
  return deviceMemory > 2 ? 'bars' : 'none';
}

function readOverride(): string | null {
  try {
    return localStorage.getItem(GLASS_KEY);
  } catch {
    return null;
  }
}

// Sets `no-glass` (and `glass-bars`) on <html> now, and again if the system's transparency setting changes.
export function applyGlassMode(): void {
  if (typeof window === 'undefined') return;
  const query = window.matchMedia?.('(prefers-reduced-transparency: reduce)');
  const apply = () => {
    const level = glassLevel({
      override: readOverride(),
      reducedTransparency: query?.matches,
      deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    });
    document.documentElement.classList.toggle('no-glass', level !== 'full');
    document.documentElement.classList.toggle('glass-bars', level === 'bars');
  };
  apply();
  query?.addEventListener?.('change', apply);
}
