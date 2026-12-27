// The key behind the picked tab of a row (Home's and Explore's chips, My Studio's kinds, Choose Canvas
// Layout's shape picker): it slides to the tab picked, and each time the row comes into view (the page
// opens, or a kept page is shown again) it grows out from the picked tab's left edge. The row sets
// --ios-key-x and --ios-key-w on itself; its key element reads them (each row's own CSS;
// .ios-key-entering, the class for the entrance, moves only the width).
import { useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';

const ENTRANCE_MS = 420;

// `picked` finds the picked tab in the row (a radio group's is aria-checked).
export default function useSlidingKey(trackRef: RefObject<HTMLElement | null>, watch: string, picked = '[aria-selected="true"]') {
  // True while the row is out of view (not yet shown, or inside a hidden page): its next placement is an entrance.
  const hidden = useRef(true);

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    let entranceTimer = 0;
    let entranceFrame = 0;

    const place = () => {
      const on = track.querySelector<HTMLElement>(picked);
      if (!on || track.offsetWidth === 0) {
        // Out of view: fold the key away, so showing the row again never flashes the old one.
        hidden.current = true;
        track.removeAttribute('data-key-ready');
        track.style.setProperty('--ios-key-w', '0px');
        return;
      }
      if (hidden.current) {
        hidden.current = false;
        // Keep the active pill painted by itself until the key starts growing (two frames later),
        // so dark/light ink never flashes invisibly against a transparent background during resize/mount.
        track.removeAttribute('data-key-ready');
        // Start at the picked tab, no width, without sliding there; then grow to its width. The
        // growing waits two frames: a row that was inside a display:none page only a moment ago
        // has no style yet to transition from, so a change in the same frame would just jump.
        track.classList.add('ios-key-entering');
        track.style.setProperty('--ios-key-x', `${on.offsetLeft}px`);
        track.style.setProperty('--ios-key-w', '0px');
        window.cancelAnimationFrame(entranceFrame);
        window.clearTimeout(entranceTimer);
        entranceFrame = window.requestAnimationFrame(() => {
          entranceFrame = window.requestAnimationFrame(() => {
            const now = track.querySelector<HTMLElement>(picked);
            const target = now || on;
            track.style.setProperty('--ios-key-x', `${target.offsetLeft}px`);
            track.style.setProperty('--ios-key-w', `${target.offsetWidth}px`);
            track.setAttribute('data-key-ready', 'true');
            entranceTimer = window.setTimeout(() => track.classList.remove('ios-key-entering'), ENTRANCE_MS);
          });
        });
        return;
      }
      track.style.setProperty('--ios-key-x', `${on.offsetLeft}px`);
      track.style.setProperty('--ios-key-w', `${on.offsetWidth}px`);
      track.setAttribute('data-key-ready', 'true');
    };

    // Also ends an entrance cut short (a tab picked mid-way), so the key slides again after.
    const stop = () => {
      window.cancelAnimationFrame(entranceFrame);
      window.clearTimeout(entranceTimer);
      track.classList.remove('ios-key-entering');
    };
    place();
    // The tabs as well as the row: a tab grows when the app's font arrives after the first
    // placement, which leaves the row's own size alone. Measured then, the key stayed as wide as
    // the fallback font's word, and the rest of the picked tab's white word sat on the bare page.
    let live = true;
    document.fonts?.ready.then(() => { if (live) place(); }, () => {});
    if (typeof ResizeObserver === 'undefined') return () => { live = false; stop(); };
    const observer = new ResizeObserver(place);
    observer.observe(track);
    for (const tab of Array.from(track.children)) observer.observe(tab);
    return () => {
      live = false;
      observer.disconnect();
      stop();
    };
  }, [trackRef, watch, picked]);
}
