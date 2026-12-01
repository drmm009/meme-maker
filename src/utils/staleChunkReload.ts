// When a new version of the app is published while someone has the old one open, the offline worker
// swaps in the new files, and the old page can no longer load a screen it hasn't opened yet (the
// sign-in sheet, the video editor…): "Failed to fetch dynamically imported module". Vite announces
// that as `vite:preloadError`; this reloads the page once into the new version instead of showing the
// error. If the reload doesn't help (the same failure within 30 seconds), the error shows as before.
const KEY = 'memelime_chunk_reload';
const WINDOW_MS = 30000;

export function installStaleChunkReload(win: Window = window, now: () => number = Date.now): void {
  win.addEventListener('vite:preloadError', (event) => {
    let last = 0;
    try {
      last = Number(win.sessionStorage.getItem(KEY)) || 0;
    } catch {
      last = 0;
    }
    if (now() - last < WINDOW_MS) return;
    try {
      win.sessionStorage.setItem(KEY, String(now()));
    } catch {
      return;
    }
    event.preventDefault();
    win.location.reload();
  });
}
