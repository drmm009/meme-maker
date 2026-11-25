// Frosted glass (CSS backdrop-filter) is drawn again by the graphics chip every frame anything behind
// it moves. A low-end phone pays for that in scrolling and battery, so on one the app swaps glass for
// solid surfaces: `html.no-glass`, styled in src/styles/noGlass.css.
//
// It goes solid when the user asked their system for less transparency, or the device reports 4 GB of
// memory or less (Chrome and Android's WebView report it; Safari doesn't, and iPhones keep the glass).
// localStorage `meme_glass_mode` set to 'on' or 'off' overrides both, for testing.

export const GLASS_KEY = 'meme_glass_mode';

export interface GlassSignals {
  override?: string | null;
  reducedTransparency?: boolean;
  deviceMemory?: number;
}

export function wantsSolidSurfaces({ override, reducedTransparency, deviceMemory }: GlassSignals): boolean {
  if (override === 'on') return false;
  if (override === 'off') return true;
  if (reducedTransparency) return true;
  return typeof deviceMemory === 'number' && deviceMemory > 0 && deviceMemory <= 4;
}

function readOverride(): string | null {
  try {
    return localStorage.getItem(GLASS_KEY);
  } catch {
    return null;
  }
}

// Sets `no-glass` on <html> now, and again if the system's transparency setting changes.
export function applyGlassMode(): void {
  if (typeof window === 'undefined') return;
  const query = window.matchMedia?.('(prefers-reduced-transparency: reduce)');
  const apply = () => {
    const solid = wantsSolidSurfaces({
      override: readOverride(),
      reducedTransparency: query?.matches,
      deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    });
    document.documentElement.classList.toggle('no-glass', solid);
  };
  apply();
  query?.addEventListener?.('change', apply);
}
