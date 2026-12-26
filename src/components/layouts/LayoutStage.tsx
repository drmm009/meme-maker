// Choose Canvas Layout's stage: every layout as a big canvas in the shape picked, side by side, the one picked in the
// middle with its name and shape under it like a print's, the next ones looking in at the edges. A swipe moves along
// them, picking as it goes; a tap on one at the side brings it over, and on the one in the middle uses it. A pick made
// elsewhere (the tiles) slides the stage there. The canvases change shape together (--clb-r, CustomLayoutBuilder.css)
// about the one picked. What it shows is said by the page's tiles and button, so screen readers skip it.
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import LayoutArt from './LayoutArt';
import type { GridSize, Layout } from './layoutList';
import { PICTURES } from './pictures';

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// How long the canvases take to change shape (CustomLayoutBuilder.css's --reshape), and a moment more.
const RESHAPE_MS = 560;
// A slide closes about two thirds of the way left to go in this long.
const SLIDE_MS = 85;
// No scrolling for this long: a swipe has come to rest.
const REST_MS = 250;
// How many on either side of the one picked are drawn: those in sight, and the next.
const NEAR = 2;

export default function LayoutStage({ layouts, picked, shape, video, size, onPick, onUse }: {
  layouts: Layout[];
  /** Which one, by its place in `layouts`. */
  picked: number;
  /** The shape's name for the one in the middle ("4:5"). */
  shape: string;
  video: boolean;
  size: GridSize;
  onPick: (index: number) => void;
  onUse: () => void;
}) {
  const view = useRef<HTMLDivElement>(null);
  const index = useRef(picked);
  useLayoutEffect(() => { index.current = picked; });

  // How far along the canvas `i` is in the middle, and which is nearest to it.
  const spot = (i: number) => {
    const el = view.current;
    const item = el?.children[i] as HTMLElement | undefined;
    return el && item ? item.offsetLeft + (item.offsetWidth - el.clientWidth) / 2 : 0;
  };
  const nearest = () => {
    const el = view.current;
    if (!el) return 0;
    let best = 0;
    for (let i = 1; i < el.children.length; i++) if (Math.abs(spot(i) - el.scrollLeft) < Math.abs(spot(best) - el.scrollLeft)) best = i;
    return best;
  };

  // Moving by itself: the one picked is `gap` from the middle, which closes frame by frame, wherever the canvases are by
  // then, until `until` at least. (The browser's own snapping, which would pull it back, is off meanwhile.)
  const move = useRef({ frame: 0, gap: 0, until: 0, at: 0 });
  const stop = useCallback(() => {
    cancelAnimationFrame(move.current.frame);
    move.current = { frame: 0, gap: 0, until: 0, at: 0 };
    if (view.current) view.current.style.scrollSnapType = '';
  }, []);
  const bring = useCallback((ms: number, gap?: number) => {
    const m = move.current;
    if (gap !== undefined) m.gap = calm() ? 0 : gap;
    m.until = Math.max(m.until, performance.now() + ms);
    if (m.frame) return;
    m.at = performance.now();
    const step = () => {
      const el = view.current;
      const now = performance.now();
      if (!el) return;
      el.style.scrollSnapType = 'none';
      m.gap *= Math.exp((m.at - now) / SLIDE_MS);
      m.at = now;
      if (Math.abs(m.gap) < 0.5) m.gap = 0;
      el.scrollLeft = spot(index.current) - m.gap;
      if (m.gap === 0 && now > m.until) stop();
      else m.frame = requestAnimationFrame(step);
    };
    m.frame = requestAnimationFrame(step);
  }, [stop]);
  useEffect(() => stop, [stop]);

  // Moved by hand, and on by itself after: the one that comes to the middle is picked as it does. Any other scrolling is
  // the canvases having changed size under it, and is put right.
  const touching = useRef(false);
  const byHand = useRef(false);
  const rest = useRef(0);
  const hand = (on: boolean) => {
    window.clearTimeout(rest.current);
    byHand.current = on || byHand.current;
    if (!touching.current) rest.current = window.setTimeout(() => { byHand.current = false; }, REST_MS);
  };
  useEffect(() => () => window.clearTimeout(rest.current), []);
  const onScroll = () => {
    if (move.current.frame) return;
    const at = nearest();
    if (byHand.current) {
      hand(false);
      if (at !== picked) onPick(at);
    } else if (at !== picked) bring(0);
  };

  // A pick made on the tiles: it slides over, from next door if it is further off.
  useEffect(() => {
    const el = view.current;
    if (!el || (!move.current.frame && nearest() === picked)) return;
    const next = (el.children[0] as HTMLElement).offsetWidth * 1.3;
    bring(0, Math.max(-next, Math.min(next, spot(picked) - el.scrollLeft)));
  }, [picked, layouts, bring]);

  // The one picked stays in the middle as the canvases change shape, or as the stage changes size (Custom's rows and
  // columns come up on it, a phone is turned, the page is shown again), from where it was if it was on the move.
  const shaped = useRef(shape);
  useEffect(() => {
    if (shaped.current === shape) return;
    shaped.current = shape;
    bring(RESHAPE_MS);
  }, [shape, bring]);
  useEffect(() => {
    const el = view.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let was = `${el.clientWidth} ${el.clientHeight}`;
    const watch = new ResizeObserver(() => {
      const is = `${el.clientWidth} ${el.clientHeight}`;
      if (is === was) return;
      was = is;
      // (Hidden behind the editor it opened, it has no size, and may come back at its start. Under a finger the browser
      // keeps it in place.)
      if (!el.clientWidth || touching.current) return;
      bring(0, byHand.current && !move.current.frame ? spot(index.current) - el.scrollLeft : undefined);
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, [bring]);

  // The pictures of the ones further along, ready before a swipe gets there.
  useEffect(() => {
    const t = window.setTimeout(() => PICTURES.forEach((src) => { new Image().src = src; }), 600);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div className="cls-room">
      <div
        className="cls-view"
        ref={view}
        onScroll={onScroll}
        // A hand on it has the last word.
        onTouchStart={() => { touching.current = true; hand(true); stop(); }}
        onTouchEnd={() => { touching.current = false; hand(true); }}
        onTouchCancel={() => { touching.current = false; hand(true); }}
        onWheel={() => { hand(true); stop(); }}
        aria-hidden="true"
        // (Else a browser makes anything that scrolls a stop for Tab.)
        tabIndex={-1}
      >
        {layouts.map((layout, i) => (
          <div key={layout.id} className={`cls-item${i === picked ? ' is-on' : ''}`} onClick={() => (i === picked ? onUse() : onPick(i))} role="presentation">
            <div className="cls-canvas">{Math.abs(i - picked) <= NEAR && <LayoutArt id={layout.id} video={video} size={size} />}</div>
            <div className="cls-plaque"><b>{layout.name}</b><span>{shape}</span></div>
          </div>
        ))}
      </div>
    </div>
  );
}
