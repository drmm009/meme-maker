// Keeping saves safe on this device. Browsers may clear a site's storage when space runs low; asking
// for "persistent" storage stops that where the browser agrees (it decides by itself, or asks once).
// And the first save that no account backs up (a guest's, or any video) says, once, that it is only here.
import { announce } from './announce';

const TOLD = 'meme_first_save_told';

const NOTES = {
  meme: 'Saved on this device only. To keep a copy, sign in or use Back up in My Studio.',
  // Cloud backup leaves videos out.
  video: 'Your video is saved on this device only. To keep a copy, use Back up in My Studio.',
};

export function keepSaves(kind: keyof typeof NOTES, backedUp = false): void {
  const storage = typeof navigator === 'undefined' ? undefined : navigator.storage;
  if (storage?.persist) {
    void (async () => {
      if (!(await storage.persisted?.())) await storage.persist();
    })().catch(() => {});
  }
  if (backedUp) return;
  const told = `${TOLD}_${kind}`;
  try {
    if (localStorage.getItem(told)) return;
    localStorage.setItem(told, '1');
  } catch {
    return;
  }
  announce(NOTES[kind], 8000);
}
