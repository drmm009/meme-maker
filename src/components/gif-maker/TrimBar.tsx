// The clip's trim: the video's frames along a strip, with the chosen part framed between two handles. Drag a handle to
// move that end, or the frame to slide the whole clip; the preview shows the moment being held (onScrub). A video of
// more than some twelve seconds has a strip longer than there is room for, which scrolls, so that its moments stay
// far enough apart to choose between: swipe along it and tap where the clip should be, or hold a handle at its edge.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import { clock, moveTrim, slideTrim } from './gifPlan';
import type { Trim } from './gifPlan';

// A second on a long video's strip, in px: the ten a GIF may have just fit a phone.
const SECOND = 24;
// A frame on the strip, and how many more than those in sight are got ready on either side.
const TILE = 36;
const SPARE = 4;
// Held this close to the strip's edge, what is dragged scrolls it along.
const EDGE = 26;
// The time is written on a long strip this often.
const MARK_S = 5;
const SEEK_MS = 3000;

type Held = 'start' | 'end' | 'slide';

// As the times are shown, so that the length is the one minus the other.
const tenths = (s: number) => Math.round(s * 10) / 10;

// The frames for the tiles `from` to `to` of `count` along the video, taken one after another.
function useFrames(url: string, duration: number, count: number, from: number, to: number) {
  const [frames, setFrames] = useState<Record<number, string>>({});
  const sight = useRef({ from, to, wake: () => {} });
  useEffect(() => {
    sight.current.from = from;
    sight.current.to = to;
    sight.current.wake();
  }, [from, to]);
  useEffect(() => {
    setFrames({});
    if (!(duration > 0) || !count) return;
    let alive = true;
    const have = new Set<number>();
    const looking = sight.current;
    // The first in sight that's missing, then those about to be.
    const next = () => {
      const { from: a, to: b } = looking;
      for (let i = a; i <= b + SPARE; i++) if (i < count && !have.has(i)) return i;
      for (let i = a - 1; i >= Math.max(0, a - SPARE); i--) if (!have.has(i)) return i;
      return -1;
    };
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.src = url;
    const canvas = document.createElement('canvas');
    (async () => {
      try {
        await new Promise((r, j) => { v.onloadeddata = r; v.onerror = j; });
        canvas.height = 108;
        canvas.width = 72;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        // The middle of the frame, as tall as the strip.
        const k = Math.max(canvas.height / v.videoHeight, canvas.width / v.videoWidth);
        const [w, h] = [v.videoWidth * k, v.videoHeight * k];
        while (alive) {
          const i = next();
          if (i < 0) {
            await new Promise<void>((r) => { looking.wake = r; });
            continue;
          }
          have.add(i);
          await new Promise<void>((r) => {
            const late = setTimeout(r, SEEK_MS);
            v.onseeked = () => { clearTimeout(late); r(); };
            v.currentTime = ((i + 0.5) / count) * duration;
          });
          ctx.drawImage(v, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
          const src = canvas.toDataURL('image/jpeg', 0.6);
          if (alive) setFrames((f) => ({ ...f, [i]: src }));
        }
      } catch { /* no frames: the strip stays plain */ }
    })();
    return () => {
      alive = false;
      looking.wake();
      v.removeAttribute('src');
      v.load();
    };
  }, [url, duration, count]);
  return frames;
}

export default function TrimBar({ url, duration, trim, onChange, onScrub, disabled }: {
  url: string;
  duration: number;
  trim: Trim;
  onChange: (t: Trim) => void;
  /** The moment being held, in seconds, while an end or the clip is dragged; null once it's let go. */
  onScrub: (t: number | null) => void;
  disabled: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
  const reel = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ width: 0, left: 0 });
  const length = Math.max(view.width, duration * SECOND);
  const long = view.width > 0 && length > view.width + 1;

  // The room there is for the strip, between its two ends (gifMaker.css).
  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => setView((v) => ({ ...v, width: Math.max(0, el.clientWidth - 28) }));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // The trim as it is now, for a drag that goes on between renders.
  const now = useRef(trim);
  useEffect(() => { now.current = trim; }, [trim]);

  // The clip in sight when the strip comes up or changes its length, and a mouse's wheel turns along it.
  useEffect(() => {
    const el = track.current;
    if (!el || !long) return;
    el.scrollLeft = Math.max(0, (now.current.start / duration) * length - 40);
    const turn = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener('wheel', turn, { passive: false });
    return () => el.removeEventListener('wheel', turn);
  }, [url, long, duration, length]);

  const count = Math.max(1, Math.round(length / TILE));
  const tile = length / count;
  const from = Math.max(0, Math.floor(view.left / tile));
  const to = Math.min(count - 1, Math.ceil((view.left + view.width) / tile));
  const frames = useFrames(url, duration, count, from, to);

  const drag = useRef<{ what: Held; offset: number; x: number; x0: number; raf: number } | null>(null);
  useEffect(() => () => { if (drag.current) cancelAnimationFrame(drag.current.raf); }, []);

  const secondsAt = (clientX: number) => {
    const r = reel.current?.getBoundingClientRect();
    return r?.width ? ((clientX - r.left) / r.width) * duration : 0;
  };
  const set = (next: Trim, what: Held) => {
    now.current = next;
    onChange(next);
    onScrub(what === 'end' ? Math.max(next.start, next.end - 0.05) : next.start);
  };
  const follow = () => {
    const g = drag.current;
    if (!g) return;
    const t = secondsAt(g.x) - g.offset;
    set(g.what === 'slide' ? slideTrim(now.current, t, duration) : moveTrim(now.current, g.what, t, duration), g.what);
  };
  const creep = () => {
    const g = drag.current;
    const el = track.current;
    if (!g || !el) return;
    const r = el.getBoundingClientRect();
    const past = g.x < r.left + EDGE ? g.x - r.left - EDGE : g.x > r.right - EDGE ? g.x - r.right + EDGE : 0;
    // Once it has been moved there: a handle may lie at the edge when it is taken hold of.
    if (past && Math.abs(g.x - g.x0) > 6) {
      const before = el.scrollLeft;
      el.scrollLeft += Math.sign(past) * Math.min(12, Math.ceil(Math.abs(past) / 3));
      if (el.scrollLeft !== before) follow();
    }
    g.raf = requestAnimationFrame(creep);
  };
  const down = (what: Held) => (e: ReactPointerEvent) => {
    if (disabled || drag.current) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    // From where on it was taken hold of, so it doesn't jump to the finger.
    const offset = secondsAt(e.clientX) - (what === 'end' ? trim.end : trim.start);
    drag.current = { what, offset, x: e.clientX, x0: e.clientX, raf: requestAnimationFrame(creep) };
  };
  const move = (e: ReactPointerEvent) => {
    if (!drag.current) return;
    drag.current.x = e.clientX;
    follow();
  };
  const up = () => {
    if (!drag.current) return;
    cancelAnimationFrame(drag.current.raf);
    drag.current = null;
    onScrub(null);
  };
  // A tap on the strip brings the clip there.
  const tap = (e: ReactMouseEvent) => {
    if (disabled || (e.target as Element).closest('.gm-window')) return;
    onChange(slideTrim(trim, secondsAt(e.clientX) - (trim.end - trim.start) / 2, duration));
  };
  const nudge = (what: 'start' | 'end') => (e: KeyboardEvent) => {
    const by = (e.key === 'ArrowLeft' ? -0.1 : e.key === 'ArrowRight' ? 0.1 : 0) * (e.shiftKey ? 10 : 1);
    if (!by || disabled) return;
    e.preventDefault();
    const next = moveTrim(trim, what, trim[what] + by, duration);
    onChange(next);
    const el = track.current;
    const x = (next[what] / duration) * length;
    if (el && long && (x < el.scrollLeft + 20 || x > el.scrollLeft + view.width - 20)) el.scrollLeft = x - view.width / 2;
  };

  const pct = (s: number) => `${(s / duration) * 100}%`;
  const marks = long ? Array.from({ length: Math.floor(duration / MARK_S) }, (_, i) => (i + 1) * MARK_S).filter((s) => s < duration - 1 && s * SECOND > view.left - 60 && s * SECOND < view.left + view.width + 60) : [];
  const handle = (what: 'start' | 'end') => (
    <span
      className={`gm-handle is-${what}`}
      role="slider"
      tabIndex={0}
      aria-label={what === 'start' ? 'Clip start' : 'Clip end'}
      aria-valuemin={0}
      aria-valuemax={Number(duration.toFixed(1))}
      aria-valuenow={Number(trim[what].toFixed(1))}
      aria-valuetext={clock(trim[what])}
      onPointerDown={down(what)}
      onKeyDown={nudge(what)}
    />
  );

  return (
    <div className="maker-box gm-trim">
      <div className="maker-box-head">
        <span className="maker-box-title">Clip</span>
        <span className="maker-box-value">{clock(trim.start)} – {clock(trim.end)} · <b>{(tenths(trim.end) - tenths(trim.start)).toFixed(1)} s</b></span>
      </div>
      <div
        className={`gm-track${disabled ? ' is-off' : ''}${long && view.left > 2 ? ' is-before' : ''}${long && view.left < length - view.width - 2 ? ' is-after' : ''}`}
        ref={track}
        onScroll={(e) => {
          const left = e.currentTarget.scrollLeft;
          setView((v) => ({ ...v, left }));
        }}
      >
        <div className="gm-reel" ref={reel} style={{ width: length } as CSSProperties} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={tap}>
          <div className="gm-strip" aria-hidden="true">
            {Object.entries(frames).filter(([i]) => Number(i) >= from - SPARE && Number(i) <= to + SPARE).map(([i, src]) => (
              <img key={i} src={src} alt="" style={{ left: Number(i) * tile, width: tile + 0.5 }} />
            ))}
          </div>
          <div className="gm-shade" style={{ left: 0, width: pct(trim.start) }} aria-hidden="true" />
          <div className="gm-shade" style={{ left: pct(trim.end), right: 0 }} aria-hidden="true" />
          {marks.map((s) => <span key={s} className="gm-mark" style={{ left: pct(s) }} aria-hidden="true">{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</span>)}
          <div className="gm-window" style={{ left: pct(trim.start), width: pct(trim.end - trim.start) }} onPointerDown={down('slide')}>
            {handle('start')}
            {handle('end')}
          </div>
        </div>
      </div>
    </div>
  );
}
