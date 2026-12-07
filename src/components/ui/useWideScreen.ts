import { useSyncExternalStore } from 'react';

// From here up the editors are laid out for a desktop: their tools are at the sides of the canvas instead of
// under it (editor/desktop, video-editor/desktop), and the pages' pop-ups are windows with a close button. The same
// width as the @media rules in the pages' and makers' stylesheets.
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
