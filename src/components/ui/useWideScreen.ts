import { useSyncExternalStore } from 'react';

// From here up the editors are laid out for a desktop: their sheets open in a panel at the side of the
// canvas instead of from the bottom. The same width as the @media rules in editor/panels/desktopPanel.css
// and video-editor/videoDesktop.css.
const WIDE = '(min-width: 1024px)';

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia?.(WIDE);
  query?.addEventListener?.('change', onChange);
  return () => query?.removeEventListener?.('change', onChange);
};
const isWide = () => Boolean(window.matchMedia?.(WIDE)?.matches);

export function useWideScreen(): boolean {
  return useSyncExternalStore(subscribe, isWide, () => false);
}
