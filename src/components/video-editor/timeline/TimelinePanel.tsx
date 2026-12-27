import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Plus, Film, SquarePlay, Image as ImageIcon, Type, Sticker, Music, type LucideIcon } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useEditorStore } from '../../../store/useVideoEditorStore';
import { DEFAULT_PX_PER_SEC, clampZoom, getContentEnd, getRulerMarks, msToPx, pxToMs, timelineSections } from './timelineMath';
import TimelineClip from './TimelineClip';
import type { ClipType, VideoClip } from '../../../model/videoProject';

// A scroll counts as the user's (and scrubs) only shortly after they touched the timeline, and not when it only went
// where the playhead took it.
const USER_SCROLL_WINDOW_MS = 1500;

const SECTION_ICONS: Record<ClipType, LucideIcon> = { video: SquarePlay, image: ImageIcon, text: Type, sticker: Sticker, audio: Music };

// Scrolling timeline with a fixed centre playhead: the tracks move under it. Scrolling scrubs,
// playback scrolls, pinch or Ctrl+wheel zooms around the playhead. The tracks are five sections by
// clip type (timelineSections), always all five, each with its icon just before the timeline's start,
// scrolling with the clips. An empty section (bar Videos, which shows Add a video) keeps one empty row
// and its icon is a button with a + badge that adds one (onAdd with the section's id).
interface TimelinePanelProps {
  onAddVideo: () => void;
  onAdd?: (section: ClipType) => void;
}

export default function TimelinePanel({ onAddVideo, onAdd }: TimelinePanelProps) {
  const { items, duration, activeItemId, selectedIds } = useEditorStore(
    useShallow((s) => ({ items: s.items, duration: s.duration, activeItemId: s.activeItemId, selectedIds: s.selectedIds }))
  );
  const [pxPerSec, setPxPerSec] = useState(DEFAULT_PX_PER_SEC);
  const [viewW, setViewW] = useState(360);
  const [snapMs, setSnapMs] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef(pxPerSec);
  const lastUserInput = useRef(0);
  // Where the timeline was last scrolled to for the playhead, and whether it's the user scrolling right now.
  const placedAt = useRef(0);
  const scrubbing = useRef(false);
  zoomRef.current = pxPerSec;

  const pad = viewW / 2;
  const contentW = msToPx(duration, pxPerSec);
  const x = (ms: number) => pad + msToPx(ms, pxPerSec);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    // Also re-sync the scroll: it resets to 0 while the panel is folded away in preview mode.
    const measure = () => {
      setViewW(el.clientWidth || 360);
      el.scrollLeft = msToPx(useEditorStore.getState().playhead, zoomRef.current);
      placedAt.current = el.scrollLeft;
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Keep the scroll position on the playhead (playback, undo, zoom) without re-rendering.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    const follow = (ms: number) => {
      const target = msToPx(ms, zoomRef.current);
      if (scrubbing.current || Math.abs(el.scrollLeft - target) <= 0.5) return;
      el.scrollLeft = target;
      placedAt.current = el.scrollLeft;
    };
    follow(useEditorStore.getState().playhead);
    return useEditorStore.subscribe((s, prev) => { if (s.playhead !== prev.playhead) follow(s.playhead); });
  }, [pxPerSec, viewW]);

  const markUserInput = () => { lastUserInput.current = performance.now(); };

  const onScroll = () => {
    const at = scrollRef.current?.scrollLeft ?? 0;
    if (performance.now() - lastUserInput.current > USER_SCROLL_WINDOW_MS || Math.abs(at - placedAt.current) < 1) return;
    const store = useEditorStore.getState();
    if (store.isPlaying) store.setIsPlaying(false);
    // (Past the video's end the playhead stays there, and the timeline can still be scrolled to what runs on.)
    scrubbing.current = true;
    store.setPlayhead(pxToMs(at, zoomRef.current));
    scrubbing.current = false;
  };

  // Ctrl/Cmd + wheel and two-finger pinch zoom. Wheel needs a non-passive listener to stop page zoom.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    const onWheel = (e: WheelEvent) => {
      markUserInput();
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      setPxPerSec((z) => clampZoom(z * (e.deltaY < 0 ? 1.12 : 0.89)));
    };
    let pinch: { d: number; z: number } | null = null;
    const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onTouchStart = (e: TouchEvent) => {
      markUserInput();
      if (e.touches.length === 2) pinch = { d: dist(e.touches), z: zoomRef.current };
    };
    const onTouchMove = (e: TouchEvent) => {
      markUserInput();
      if (pinch && e.touches.length === 2) {
        e.preventDefault();
        setPxPerSec(clampZoom(pinch.z * (dist(e.touches) / pinch.d)));
      }
    };
    const onTouchEnd = (e: TouchEvent) => { markUserInput(); if (e.touches.length < 2) pinch = null; };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd);
    el.addEventListener('pointerdown', markUserInput);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('pointerdown', markUserInput);
    };
  }, []);

  const sections = timelineSections(items);
  const videos = items.filter((i): i is VideoClip => i.type === 'video');
  const end = getContentEnd(items, 0);
  const lastVideo = videos.length ? videos.reduce((a, b) => (b.endMs > a.endMs ? b : a)) : null;

  return (
    <div className="vt-timeline">
      <div
        ref={scrollRef}
        className="vt-scroll"
        onScroll={onScroll}
        onClick={() => useEditorStore.getState().setActiveItem(null)}
      >
        <div className="vt-canvas" style={{ width: pad * 2 + contentW }}>
          <div className="vt-ruler">
            {getRulerMarks(duration, pxPerSec).map((m) => (
              <span key={m.ms} className={m.major ? 'vt-tick' : 'vt-dot'} style={{ left: x(m.ms) }}>
                {m.label}
              </span>
            ))}
          </div>

          {/* What runs on past here (a long song) isn't in the video. */}
          {end > 0 && <div className="vt-past-end" style={{ left: x(end) }} aria-hidden="true" />}

          <div className="vt-tracks">
            {sections.map((section) => {
              const Icon = SECTION_ICONS[section.id];
              return (
                <div key={section.id} className={`vt-section vt-section--${section.id}`}>
                  {section.lines.length || section.id === 'video' ? (
                    <div className="vt-section-icon" role="img" aria-label={section.label} style={{ left: pad - 46 }}>
                      <Icon size={15} strokeWidth={1.9} aria-hidden="true" />
                    </div>
                  ) : (
                    <button type="button" className="vt-waiting-btn" style={{ left: pad - 43 }}
                      aria-label={section.add} title={section.add}
                      onClick={(e) => { e.stopPropagation(); onAdd?.(section.id); }}>
                      <Plus size={11} strokeWidth={2.6} aria-hidden="true" />
                      <Icon size={15} strokeWidth={1.9} aria-hidden="true" />
                    </button>
                  )}
                  <div className="vt-section-lines">
                    {section.lines.map((line) => (
                      <div key={line[0].id} className={`vt-row vt-row--${section.id}`}>
                        {line.map((clip) => (
                          <TimelineClip
                            key={clip.id}
                            item={clip}
                            left={x(clip.startMs)}
                            width={Math.max(24, msToPx(clip.endMs - clip.startMs, pxPerSec))}
                            selected={clip.id === activeItemId}
                            picked={selectedIds.includes(clip.id)}
                            picking={selectedIds.length > 0}
                            pxPerSec={pxPerSec}
                            onSnap={setSnapMs}
                          />
                        ))}
                        {lastVideo && line.includes(lastVideo) && (
                          <button
                            type="button"
                            className="vt-add-after"
                            style={{ left: x(lastVideo.endMs) + 6 }}
                            onClick={(e) => { e.stopPropagation(); onAddVideo(); }}
                            aria-label="Add video"
                          >
                            <Plus size={18} strokeWidth={3} />
                          </button>
                        )}
                      </div>
                    ))}
                    {!section.lines.length && section.id !== 'video' && <div className={`vt-row vt-row--${section.id} vt-row--empty`} />}
                    {section.id === 'video' && !lastVideo && (
                      <div className="vt-row vt-row--video">
                        <button
                          type="button"
                          className="vt-empty-clip"
                          // Starts at the playhead, in the middle: kept short enough to end on screen.
                          style={{ left: pad, width: Math.min(190, pad - 16) }}
                          onClick={(e) => { e.stopPropagation(); onAddVideo(); }}
                        >
                          <Film size={16} /> Add a video
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {snapMs !== null && <div className="vt-snap-line" style={{ left: x(snapMs) }} />}
        </div>
      </div>
      <div className="vt-playhead" aria-hidden="true"><span className="vt-playhead-knob" /></div>
    </div>
  );
}
