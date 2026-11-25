// iOS raises the keyboard only for a field focused inside the tap itself, and the writing mode's
// field appears a moment after. So the button that opens it first focuses a hidden field the writer
// keeps mounted (PRIMER_ID); the writer then moves focus to its own, and the keyboard stays up.
export const PRIMER_ID = 'ie-writer-primer';

export function primeKeyboard(): void {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(PRIMER_ID) as HTMLInputElement | null;
  try {
    el?.focus({ preventScroll: true });
  } catch {
    // Focus is a nicety here; the writer focuses its own field anyway.
  }
}
