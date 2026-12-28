// iOS Home Screen standalone PWAs with viewport-fit=cover and apple-mobile-web-app-status-bar-style=black-translucent
// draw from the physical top of the screen but can misreport a shorter layout viewport (window.innerHeight, 100%,
// and 100dvh short by the status bar height, e.g. ~59pt on Dynamic Island iPhones), leaving an empty band below
// fixed full-screen editors. Only when running as an iOS standalone app at full screen width and reporting less
// than the physical screen height, set --app-height and data-ios-standalone on <html>. Everywhere else (Safari
// browser tabs, Android, desktop, iPad Split View) leave both unset.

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

const isIosStandalone = (): boolean =>
  typeof navigator !== 'undefined' && (navigator as StandaloneNavigator).standalone === true;

/** The full screen height in CSS pixels for the current orientation. */
export const screenHeight = (screenW: number, screenH: number, landscape: boolean): number =>
  landscape ? Math.min(screenW, screenH) : Math.max(screenW, screenH);

/** The full screen width in CSS pixels for the current orientation. */
export const screenWidth = (screenW: number, screenH: number, landscape: boolean): number =>
  landscape ? Math.max(screenW, screenH) : Math.min(screenW, screenH);

/** Returns the real screen height to apply in iOS standalone mode, or null when no fix is needed. */
export function appHeightFix({ standalone, innerWidth, innerHeight, screenW, screenH }: ViewportSnapshot): number | null {
  if (!standalone || screenW <= 0 || screenH <= 0) return null;
  const landscape = innerWidth > innerHeight;
  const expectedW = screenWidth(screenW, screenH, landscape);
  const fullH = screenHeight(screenW, screenH, landscape);
  // Skip non-full-width windows (e.g. iPad Split View / Slide Over).
  if (Math.abs(innerWidth - expectedW) > 1) return null;
  return innerHeight < fullH - 1 ? fullH : null;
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
