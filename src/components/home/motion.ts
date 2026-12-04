// Whether Home's pieces may move: not when the system asks for less motion, nor on a low-end phone
// (html.no-glass, src/utils/glassMode.ts). Then they show their still, finished state.
export function motionAllowed(): boolean {
  if (typeof window === 'undefined') return false;
  if (document.documentElement.classList.contains('no-glass')) return false;
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Calls `onChange` as `el` comes on and goes off screen; a no-op where there's no IntersectionObserver. */
export function watchOnScreen(el: Element, onChange: (onScreen: boolean) => void, threshold = 0): () => void {
  if (typeof IntersectionObserver === 'undefined') return () => {};
  const io = new IntersectionObserver(([entry]) => onChange(entry.isIntersecting), { threshold });
  io.observe(el);
  return () => io.disconnect();
}
