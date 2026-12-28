// iOS Home Screen standalone PWAs with viewport-fit=cover and apple-mobile-web-app-status-bar-style=black-translucent
// hit WebKit bugs (237961 / 254868) where 100%, 100dvh, position: fixed; inset: 0, and sometimes window.innerHeight
// stop short by the status bar height (~59–62pt on Dynamic Island iPhones), leaving an empty band at the bottom.
// On full-width iOS standalone apps, always publish --app-height (physical screen height for the current orientation)
// and data-ios-standalone="true" on <html> so fixed editors, makers, and sheet backdrops span the real screen height.
// Safari browser tabs, Android, desktop, and iPad Split View are left untouched.

interface StandaloneNavigator extends Navigator {
  standalone?: boolean;
}

export interface ViewportSnapshot {
  standalone: boolean;
  innerWidth: number;
  innerHeight: number;
  screenW: number;
  screenH: number;
}

const isIosDevice = (): boolean =>
  typeof navigator !== 'undefined' &&
  (/iP(hone|ad|od)/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

const isStandaloneMode = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  if ((navigator as StandaloneNavigator).standalone === true) return true;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(display-mode: standalone)').matches;
  }
  return false;
};

const isIosStandalone = (): boolean => isIosDevice() && isStandaloneMode();

/** The full screen height in CSS pixels for the current orientation. */
export const screenHeight = (screenW: number, screenH: number, landscape: boolean): number =>
  landscape ? Math.min(screenW, screenH) : Math.max(screenW, screenH);

/** The full screen width in CSS pixels for the current orientation. */
export const screenWidth = (screenW: number, screenH: number, landscape: boolean): number =>
  landscape ? Math.max(screenW, screenH) : Math.min(screenW, screenH);

/**
 * Returns the real full-screen height to apply in iOS standalone mode, or null when not applicable.
 * Always returns fullH for full-width iOS standalone windows even if window.innerHeight claims fullH,
 * because WebKit can still size CSS `inset: 0` / `100%` / `100dvh` short by the status bar height.
 */
export function appHeightFix({ standalone, innerWidth, innerHeight, screenW, screenH }: ViewportSnapshot): number | null {
  if (!standalone || screenW <= 0 || screenH <= 0) return null;
  const landscape = innerWidth > innerHeight;
  const expectedW = screenWidth(screenW, screenH, landscape);
  const fullH = screenHeight(screenW, screenH, landscape);
  // Skip non-full-width windows (e.g. iPad Split View / Slide Over).
  if (Math.abs(innerWidth - expectedW) > 2) return null;
  return fullH;
}

export function watchStandaloneViewport(): () => void {
  if (typeof window === 'undefined' || !isIosStandalone()) return () => {};
  const root = document.documentElement;
  let timer = 0;

  const apply = () => {
    const h = appHeightFix({
      standalone: true,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      screenW: window.screen.width,
      screenH: window.screen.height,
    });
    if (h) {
      root.style.setProperty('--app-height', `${h}px`);
      root.dataset.iosStandalone = 'true';
    } else {
      root.style.removeProperty('--app-height');
      delete root.dataset.iosStandalone;
    }
  };

  const onOrientation = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(apply, 300);
  };

  apply();
  window.addEventListener('resize', apply);
  window.addEventListener('orientationchange', onOrientation);
  window.addEventListener('pageshow', apply);

  return () => {
    window.clearTimeout(timer);
    window.removeEventListener('resize', apply);
    window.removeEventListener('orientationchange', onOrientation);
    window.removeEventListener('pageshow', apply);
    root.style.removeProperty('--app-height');
    delete root.dataset.iosStandalone;
  };
}
