// The editor's own colour in the shade that shows on any picture, for what is drawn on the canvas (the selection's frame
// and handles, the guides): --mk-mid on the editor's root (makers/makerColours.css).
const FALLBACK = '#ff5a36';
export function accent(): string {
  const root = typeof document === 'undefined' ? null : document.querySelector('.vt-editor');
  return (root && getComputedStyle(root).getPropertyValue('--mk-mid').trim()) || FALLBACK;
}
