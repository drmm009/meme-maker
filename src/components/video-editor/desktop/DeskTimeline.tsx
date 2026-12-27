import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Copy, Image as ImageIcon, Music, Plus, Scissors, SquarePlay, Sticker, Trash2, Type, ZoomIn, ZoomOut } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useEditorStore } from '../../../store/useVideoEditorStore';
import type { Clip } from '../../../model/videoProject';
import TimelineClip from '../timeline/TimelineClip';
import { DEFAULT_PX_PER_SEC, MAX_PX_PER_SEC, formatClock, getContentEnd, getRulerMarks, msToPx, pxToMs, timelineSections } from '../timeline/timelineMath';
import { canSwap, swapped } from '../../../utils/retime';
import { canSplitAt, splitAtPlayhead } from './splitClip';

interface Store {
  items: Clip[];
  duration: number;
  playhead: number;
  isPlaying: boolean;
  activeItemId: string | null;
  selectedIds: string[];
  setPlayhead: (ms: number) => void;
  setIsPlaying: (on: boolean) => void;
  setActiveItem: (id: string | null) => void;
  duplicateItem: (id: string) => void;
  duplicateItems: (ids: string[]) => void;
  removeItem: (id: string) => void;
  removeItems: (ids: string[]) => void;
}
const store = () => useEditorStore.getState() as unknown as Store;

// The track names' column, and the room before 0 so the playhead's knob shows whole there.
const NAMES_W = 124;
const LEAD = 14;
const AT_ZERO = NAMES_W + LEAD;
// Far enough out that a long video fits (the phone's timeline stops at 30).
const MIN_ZOOM = 6;
const clampZoom = (z: number) => Math.min(MAX_PX_PER_SEC, Math.max(MIN_ZOOM, z));

const ICONS: Record<string, LucideIcon> = { video: SquarePlay, image: ImageIcon, text: Type, sticker: Sticker, audio: Music };

interface Section { id: string; label: string; add: string; lines: Clip[][] }

// Split, Play earlier and later, Duplicate and Delete for what's selected. Its own component, so the playhead doesn't redraw the tracks.
function ClipButtons() {
  const { activeItemId, selectedIds, split, sooner, later } = useEditorStore(useShallow((s: Store) => ({
    activeItemId: s.activeItemId,
    selectedIds: s.selectedIds,
    split: canSplitAt(s.items, s.activeItemId, s.playhead),
    sooner: canSwap(s.items, s.activeItemId, -1),
    later: canSwap(s.items, s.activeItemId, 1),
  }))) as { activeItemId: string | null; selectedIds: string[]; split: boolean; sooner: boolean; later: boolean };
  const swap = (dir: 1 | -1) => () => useEditorStore.getState().retime((items) => swapped(items, activeItemId as string, dir));
  const none = !activeItemId && !selectedIds.length;
  return (
    <div className="vtd-bar-start" role="toolbar" aria-label="Clip">
      <button type="button" className="de-icon-btn vtd-split" disabled={!split} title="Split at the playhead (S)" onClick={splitAtPlayhead}>
        <Scissors size={16} strokeWidth={2} aria-hidden="true" />Split
      </button>
      <button type="button" className="de-icon-btn" disabled={!sooner} aria-label="Play earlier" title="Play before the clip before it" onClick={swap(-1)}>
        <ArrowLeft size={16} strokeWidth={2} />
      </button>
      <button type="button" className="de-icon-btn" disabled={!later} aria-label="Play later" title="Play after the clip after it" onClick={swap(1)}>
        <ArrowRight size={16} strokeWidth={2} />
      </button>
      <button type="button" className="de-icon-btn" disabled={none} aria-label="Duplicate clip" title="Duplicate (Ctrl+D)" onClick={() => (activeItemId ? store().duplicateItem(activeItemId) : store().duplicateItems(selectedIds))}>
        <Copy size={16} strokeWidth={2} />
      </button>
      <button type="button" className="de-icon-btn de-icon-btn--danger" disabled={none} aria-label="Delete clip" title="Delete (Del)" onClick={() => (activeItemId ? store().removeItem(activeItemId) : store().removeItems(selectedIds))}>
        <Trash2 size={16} strokeWidth={2} />
      </button>
    </div>
  );
}

// The desktop video editor's timeline, always open under the stage: a bar (the selected clip's Split, Duplicate and
// Delete, the play controls it's given, the zoom), then a track per kind of clip, its name on the left staying put.
// The playhead moves along a still timeline: click or drag on the ruler to go to a moment, or click an empty bit of
// a track. Ctrl and the wheel zoom about the pointer. (On a phone the tracks move under a fixed playhead instead:
// timeline/TimelinePanel.)
export default function DeskTimeline({ onAdd, children }: { onAdd: (section: string) => void; children: ReactNode }) {
  const { items, duration, activeItemId, selectedIds } = useEditorStore(
    useShallow((s: Store) => ({ items: s.items, duration: s.duration, activeItemId: s.activeItemId, selectedIds: s.selectedIds })),
  ) as Pick<Store, 'items' | 'duration' | 'activeItemId' | 'selectedIds'>;
  const [zoom, setZoom] = useState(DEFAULT_PX_PER_SEC);
  const [viewW, setViewW] = useState(900);
  const [snapMs, setSnapMs] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  // The moment kept under the pointer while zooming.
  const anchor = useRef<{ ms: number; at: number } | null>(null);

  const shownMs = Math.max(duration, pxToMs(Math.max(0, viewW - AT_ZERO - 24), zoom));
  const x = (ms: number) => AT_ZERO + msToPx(ms, zoom);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    const measure = () => setViewW(el.clientWidth || 900);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Scrolled behind the track names, the playhead doesn't show over them.
  const tuckHead = () => {
    const el = scrollRef.current;
    if (el && headRef.current) headRef.current.style.visibility = AT_ZERO + msToPx(store().playhead, zoomRef.current) < el.scrollLeft + NAMES_W ? 'hidden' : '';
  };
  // The playhead is placed without a render; while playing, the view turns a page as it reaches the edge.
  useLayoutEffect(() => {
    const place = (ms: number, follow: boolean) => {
      const el = scrollRef.current;
      const at = AT_ZERO + msToPx(ms, zoom);
      if (headRef.current) {
        headRef.current.style.transform = `translateX(${at}px)`;
        headRef.current.setAttribute('aria-valuenow', String(Math.round(ms / 100) / 10));
      }
      if (el && follow && (at > el.scrollLeft + el.clientWidth - 32 || at < el.scrollLeft + NAMES_W)) el.scrollLeft = at - NAMES_W - 40;
      tuckHead();
    };
    place(store().playhead, false);
    return useEditorStore.subscribe((s: Store, prev: Store) => { if (s.playhead !== prev.playhead) place(s.playhead, s.isPlaying); });
  }, [zoom]);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || !anchor.current) return;
    el.scrollLeft = AT_ZERO + msToPx(anchor.current.ms, zoom) - anchor.current.at;
    anchor.current = null;
  }, [zoom]);

  // Zooms with `at` (px from the view's left; the playhead when not given) staying where it is.
  const zoomTo = (next: number, at?: number) => {
    const el = scrollRef.current;
    if (el) {
      const head = AT_ZERO + msToPx(store().playhead, zoomRef.current) - el.scrollLeft;
      const px = at ?? (head > NAMES_W && head < el.clientWidth ? head : AT_ZERO);
      anchor.current = { ms: pxToMs(el.scrollLeft + px - AT_ZERO, zoomRef.current), at: px };
    }
    setZoom(clampZoom(next));
  };
  const zoomToRef = useRef(zoomTo);
  zoomToRef.current = zoomTo;
  const fit = () => {
    const end = getContentEnd(items, duration);
    setZoom(clampZoom(((viewW - AT_ZERO - 72) / Math.max(1, end)) * 1000));
    if (scrollRef.current) scrollRef.current.scrollLeft = 0;
  };

  // Ctrl and the wheel: a listener of its own, as the page's zoom is only stopped by a non-passive one.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      zoomToRef.current(zoomRef.current * (e.deltaY < 0 ? 1.15 : 0.87), Math.max(AT_ZERO, e.clientX - el.getBoundingClientRect().left));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const goTo = (clientX: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const s = store();
    if (s.isPlaying) s.setIsPlaying(false);
    s.setPlayhead(Math.max(0, pxToMs(clientX - el.getBoundingClientRect().left + el.scrollLeft - AT_ZERO, zoomRef.current)));
  };
  // Dragging on the ruler or by the playhead's knob.
  const scrub = (e: ReactPointerEvent) => {
    if (e.button > 0) return;
    e.preventDefault();
    e.stopPropagation();
    goTo(e.clientX);
    const onMove = (ev: PointerEvent) => goTo(ev.clientX);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };
  const onHeadKey = (e: KeyboardEvent) => {
    if (e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    store().setPlayhead(e.key === 'Home' ? 0 : getContentEnd(items, duration));
  };

  const end = getContentEnd(items, 0);
  return (
    <section className="vtd-timeline" aria-label="Timeline">
      <div className="vtd-bar">
        <ClipButtons />
        {children}
        <div className="vtd-bar-end">
          <button type="button" className="de-icon-btn" aria-label="Zoom out" title="Zoom out (Ctrl and scroll)" disabled={zoom <= MIN_ZOOM} onClick={() => zoomTo(zoom / 1.4)}><ZoomOut size={16} /></button>
          <button type="button" className="de-icon-btn" aria-label="Zoom in" title="Zoom in (Ctrl and scroll)" disabled={zoom >= MAX_PX_PER_SEC} onClick={() => zoomTo(zoom * 1.4)}><ZoomIn size={16} /></button>
          <button type="button" className="de-icon-btn vtd-fit" title="Show the whole video" disabled={!items.length} onClick={fit}>Fit</button>
        </div>
      </div>
      <div ref={scrollRef} className="vtd-scroll" onScroll={tuckHead}>
        <div className="vtd-canvas" style={{ width: AT_ZERO + msToPx(shownMs, zoom) + 24 }}>
          <div className="vtd-ruler" onPointerDown={scrub}>
            <span className="vtd-ruler-corner" aria-hidden="true" />
            {getRulerMarks(shownMs, zoom).map((m) => (
              <span key={m.ms} className={m.major ? 'vtd-tick' : 'vtd-tick vtd-tick--half'} style={{ left: x(m.ms) }}>{m.major ? formatClock(m.ms) : null}</span>
            ))}
          </div>
          {/* What runs on past here (a long song) isn't in the video. */}
          {end > 0 && <div className="vt-past-end" style={{ left: x(end) }} aria-hidden="true" />}
          <div className="vtd-tracks">
            {(timelineSections(items) as Section[]).map((section) => {
              const Icon = ICONS[section.id];
              return (
                <div key={section.id} className={`vt-section vt-section--${section.id} vtd-track${section.lines.length ? '' : ' is-empty'}`}>
                  <div className="vtd-name">
                    <Icon size={15} strokeWidth={1.9} aria-hidden="true" />
                    <span>{section.label}</span>
                    <button type="button" className="vtd-add" aria-label={section.add} title={section.add} onClick={() => onAdd(section.id)}><Plus size={14} strokeWidth={2.4} /></button>
                  </div>
                  {/* An empty bit of a track: go there, and let go of the selected clip. */}
                  <div
                    className="vtd-lines"
                    onClick={(e) => {
                      store().setActiveItem(null);
                      goTo(e.clientX);
                    }}
                  >
                    {section.lines.map((line) => (
                      <div key={line[0].id} className={`vt-row vt-row--${section.id}`}>
                        {line.map((clip) => (
                          <TimelineClip
                            key={clip.id}
                            direct
                            item={clip}
                            left={x(clip.startMs) - NAMES_W}
                            width={Math.max(10, msToPx(clip.endMs - clip.startMs, zoom))}
                            selected={clip.id === activeItemId}
                            picked={selectedIds.includes(clip.id)}
                            picking={selectedIds.length > 0}
                            pxPerSec={zoom}
                            onSnap={setSnapMs}
                          />
                        ))}
                      </div>
                    ))}
                    {!section.lines.length && <div className="vt-row" />}
                  </div>
                </div>
              );
            })}
          </div>
          {snapMs !== null && <div className="vtd-snap" style={{ left: x(snapMs) }} />}
          <div
            ref={headRef}
            className="vtd-head"
            role="slider"
            tabIndex={0}
            aria-label="Playhead"
            aria-valuemin={0}
            aria-valuemax={Math.round(end / 100) / 10}
            aria-valuenow={0}
            onKeyDown={onHeadKey}
          >
            <span className="vtd-head-knob" onPointerDown={scrub} />
          </div>
        </div>
      </div>
    </section>
  );
}
