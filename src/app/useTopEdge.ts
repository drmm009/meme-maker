// What is at the top of the screen, for Safari's status bar (App.css's .top-edge): the header, the
// page itself on a phone page that hides it, or an editor's own top bar. <meta name="theme-color"> follows
// the strip's colour (older iPhones and Chrome on Android tint their bars with it), on each page and
// theme, and when the window crosses the phone width.
import { useEffect, useRef } from 'react';
import { HEADERLESS_ON_PHONE, isFullScreen, type View } from './views';
import type { Theme } from './useTheme';

export type TopEdge = 'editor' | 'bare' | 'header';

export function useTopEdge(view: View, theme: Theme) {
  const edge: TopEdge = isFullScreen(view) ? 'editor' : HEADERLESS_ON_PHONE.includes(view) ? 'bare' : 'header';
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    const strip = ref.current;
    if (!meta || !strip) return undefined;
    // A hidden strip (the header is showing) still carries the header's colour.
    const sync = () => meta.setAttribute('content', getComputedStyle(strip).backgroundColor);
    sync();
    const phone = window.matchMedia?.('(width <= 900px)');
    phone?.addEventListener?.('change', sync);
    return () => phone?.removeEventListener?.('change', sync);
  }, [theme, edge]);

  return { edge, ref };
}
