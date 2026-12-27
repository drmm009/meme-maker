import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Eye, EyeOff, Music, VolumeX } from 'lucide-react';
import { oneStep, useEditorStore } from '../../../store/useVideoEditorStore';
import { findSnap, pxToMs } from './timelineMath';
import { endAt, mainClips, startAt, startOnly } from '../../../utils/retime';
import { filmstripTiles, loadFilmstrip, type Filmstrip } from '../../../utils/filmstrip';
import { clipPunchTimes } from '../../../utils/zoomPunch';
import { loadPeaks, waveBarsFor, type Peaks } from '../../../utils/waveform';
import type { Clip, ClipFields } from '../../../model/videoProject';

// Inner height of a video clip (56px row minus borders); filmstrip tiles are this tall.
const VIDEO_TILE_H = 52;

// Frames sampled along a video, or null while they load (the clip shows its thumbnail meanwhile).
function useFilmstrip(url: string | undefined, enabled: boolean) {
  const [strip, setStrip] = useState<Filmstrip | null>(null);
  useEffect(() => {
    if (!enabled || !url) return undefined;
    let alive = true;
    loadFilmstrip(url).then((s) => { if (alive) setStrip(s); }).catch(() => {});
    return () => { alive = false; };
  }, [url, enabled]);
  return strip;
}

// A sound's loudness peaks, or null while it decodes (or if it can't be).
function useWaveform(url: string | undefined, enabled: boolean) {
  const [peaks, setPeaks] = useState<Peaks | null>(null);
  useEffect(() => {
    if (!enabled || !url) return undefined;
    let alive = true;
    loadPeaks(url).then((p) => { if (alive) setPeaks(p); }).catch(() => {});
    return () => { alive = false; };
  }, [url, enabled]);
  return peaks;
}

const MAX_MS = 100000;
const MIN_CLIP_MS = 100;
// The waveform sits 6px inside the clip on each side; one bar per 4px.
const WAVE_INSET = 6;
const WAVE_BAR_PX = 4;

const clipLabel = (item: Clip) => {
  if (item.type === 'text') return item.text || 'Text';
  if (item.type === 'audio') return item.name || 'Sound';
  return item.name || item.type;
};

type DragAction = 'move' | 'trim-start' | 'trim-end';

interface TimelineClipProps {
  item: Clip;
  left: number;
  width: number;
  selected: boolean;
  picked?: boolean;
  picking?: boolean;
  pxPerSec: number;
  onSnap: (ms: number | null) => void;
  direct?: boolean;
}

// The playhead back inside the video, when a drag made it shorter.
const keepPlayheadIn = () => {
  const { playhead, setPlayhead } = useEditorStore.getState();
  setPlayhead(playhead);
};

// How long a press picks a clip (to select several), and how far a finger may wander meanwhile.
const PICK_PRESS_MS = 450;
const PICK_SLOP_PX = 8;

// One clip on a track. Tap selects; once selected it can be dragged and trimmed from either end.
// A long press (or Shift/Ctrl-click) picks it to select several; while picking, taps add or remove
// clips and dragging a picked clip moves them all.
// `direct` (the desktop timeline): a mouse press selects the clip and drags it in one go, once it has moved a few
// pixels, and holding still picks nothing.
export default function TimelineClip({ item, left, width, selected, picked = false, picking = false, pxPerSec, onSnap, direct = false }: TimelineClipProps) {
  const [trimming, setTrimming] = useState<DragAction | null>(null);
  const pressRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const skipClickRef = useRef(false);
  // Whichever of these this kind of clip has.
  const f: ClipFields = item;
  const strip = useFilmstrip(f.url, item.type === 'video');
  const peaks = useWaveform(f.url, item.type === 'audio');
  const waveWidth = Math.max(0, width - 2 * WAVE_INSET);
  // The sound under the clip; flat while it decodes.
  const bars = item.type !== 'audio' ? []
    : peaks ? waveBarsFor(peaks, { width: waveWidth, pxPerSec, trimStartMs: item.trimStartMs || 0, rate: item.playbackRate || 1, barPx: WAVE_BAR_PX })
    : Array.from({ length: Math.max(1, Math.floor(waveWidth / WAVE_BAR_PX)) }, () => 6);
  const thumb = item.type === 'video'
    ? (strip ? null : item.thumbnailUrl)
    : (item.type === 'image' || item.type === 'sticker') ? item.url : null;
  const tiles = strip
    ? filmstripTiles({ width, tileWidth: VIDEO_TILE_H * strip.aspect, trimStartMs: f.trimStartMs || 0, rate: f.playbackRate || 1, pxPerSec, frameTimes: strip.times })
    : [];

  // Long press: picks the clip unless the finger moves (scrolling the timeline) or lifts first.
  const startPress = (e: ReactPointerEvent) => {
    if (e.button > 0) return;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const cancel = () => {
      clearTimeout(pressRef.current);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', cancel);
      window.removeEventListener('pointercancel', cancel);
    };
    const onMove = (ev: PointerEvent) => { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > PICK_SLOP_PX) cancel(); };
    pressRef.current = setTimeout(() => {
      cancel();
      skipClickRef.current = true;
      navigator.vibrate?.(12);
      useEditorStore.getState().togglePicked(item.id);
    }, PICK_PRESS_MS);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', cancel);
    window.addEventListener('pointercancel', cancel);
  };

  // Dragging a picked clip moves every picked clip by the same amount.
  const startGroupDrag = (e: ReactPointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const store = useEditorStore.getState();
    const from = Object.fromEntries(store.items.filter((i) => store.selectedIds.includes(i.id)).map((i) => [i.id, { startMs: i.startMs, endMs: i.endMs }]));
    const startX = e.clientX;
    const finish = oneStep();
    let moved = false;
    const onMove = (ev: PointerEvent) => {
      if (!moved && Math.abs(ev.clientX - startX) < 3) return;
      moved = true;
      useEditorStore.getState().shiftItems(from, pxToMs(ev.clientX - startX, pxPerSec));
    };
    const onUp = () => {
      if (moved) skipClickRef.current = true;
      keepPlayheadIn();
      finish();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const startDrag = (e: ReactPointerEvent, action: DragAction) => {
    if (picked && action === 'move') { if (e.button === 0) startGroupDrag(e); return; }
    const grab = direct && e.pointerType !== 'touch';
    if (grab && (e.button > 0 || picking || e.shiftKey || e.ctrlKey || e.metaKey)) return;
    if (grab && !selected) useEditorStore.getState().setActiveItem(item.id);
    if (!selected && !grab) { if (!picking) startPress(e); return; }
    if (e.button > 0) return;
    e.stopPropagation();
    e.preventDefault();
    const store = useEditorStore.getState();
    // Trims work from the clips as they are now, so going back and forth leaves them as they were.
    const from = store.items;
    const startX = e.clientX;
    const { startMs, endMs } = item;
    const trimStartMs = f.trimStartMs || 0;
    // Media can't be trimmed past the start of its footage, and a sound can't run past the end of its file. (A video can:
    // its last frame holds. It lines up with the end of its footage on the way.)
    const rate = f.playbackRate || 1;
    const isMedia = item.type === 'video' || item.type === 'audio';
    // What was cut from a start can be pulled back out: over the clip before it, or for the first one before the video's
    // start (it closes up after). One standing apart stops there.
    const main = mainClips(from).some((m) => m.id === item.id);
    const footageStart = isMedia ? startMs - trimStartMs / rate : 0;
    const earliestStart = main && startMs <= 0 ? footageStart : Math.max(0, footageStart);
    const footageEnd = isMedia && f.sourceDurationMs ? startMs + (f.sourceDurationMs - trimStartMs) / rate : MAX_MS;
    const latestEnd = item.type === 'audio' ? footageEnd : MAX_MS;
    // What plays after a video moves along with its end, so there is nothing there to line up with.
    const follows = action === 'trim-end' && main;
    const points = [0, store.playhead, ...from.filter((i) => i.id !== item.id).flatMap((i) => [i.startMs, i.endMs])].filter((ms) => !follows || ms <= endMs);
    if (action === 'trim-end') points.push(endMs, footageEnd);
    const threshold = pxToMs(10, pxPerSec);

    const finish = oneStep();
    let cutAt: number | null = null; // where the edge being trimmed is
    let moved = !grab;
    const onMove = (ev: PointerEvent) => {
      if (!moved && Math.abs(ev.clientX - startX) < 4) return;
      moved = true;
      const delta = pxToMs(ev.clientX - startX, pxPerSec);
      const { updateItem, retime } = useEditorStore.getState();
      let snap: number | null = null;
      if (action === 'move') {
        const len = endMs - startMs;
        let s = startMs + delta;
        const startSnap = findSnap(s, points, threshold);
        const endSnap = findSnap(s + len, points, threshold);
        if (startSnap !== null) { s = startSnap; snap = startSnap; } else if (endSnap !== null) { s = endSnap - len; snap = endSnap; }
        s = Math.max(0, Math.min(s, MAX_MS - len));
        updateItem(item.id, { startMs: s, endMs: s + len });
      } else if (action === 'trim-start') {
        let s = startMs + delta;
        const sn = findSnap(s, points, threshold);
        if (sn !== null) { s = sn; snap = sn; }
        const start = Math.max(earliestStart, Math.min(s, endMs - MIN_CLIP_MS));
        cutAt = start;
        retime((items) => startOnly(items, item.id, start), from);
      } else {
        let e = endMs + delta;
        const sn = findSnap(e, points, threshold);
        if (sn !== null) { e = sn; snap = sn; }
        const end = Math.min(MAX_MS, latestEnd, Math.max(startMs + MIN_CLIP_MS, e));
        cutAt = end;
        retime((items) => endAt(items, item.id, end), from);
      }
      setTrimming(action === 'move' ? null : action);
      onSnap(snap);
    };
    const onUp = () => {
      onSnap(null);
      setTrimming(null);
      if (cutAt !== null) {
        // The start's place closes up now, and the playhead goes back to the moment it was on.
        const at = cutAt;
        const cut = (items: Clip[]) => (action === 'trim-start' ? startAt : endAt)(items, item.id, at);
        const s = useEditorStore.getState();
        s.retime(cut, from);
        s.setPlayhead(cut(from).at(s.playhead));
      }
      keepPlayheadIn();
      finish();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const hasEye = item.type !== 'audio' && (selected || item.hidden) && !trimming;
  return (
    <div
      className={`vt-clip vt-clip--${item.type}${selected ? ' is-selected' : ''}${picked ? ' is-picked' : ''}${item.hidden ? ' is-hidden' : ''}${hasEye ? ' has-eye' : ''}`}
      style={{ left, width, ...(thumb ? { backgroundImage: `url(${thumb})` } : {}) }}
      data-clip-id={item.id}
      onClick={(e) => {
        e.stopPropagation();
        if (skipClickRef.current) { skipClickRef.current = false; return; }
        const store = useEditorStore.getState();
        if (picking || e.shiftKey || e.ctrlKey || e.metaKey) store.togglePicked(item.id);
        else store.setActiveItem(item.id);
      }}
      onPointerDown={(e) => startDrag(e, 'move')}
    >
      {tiles.length > 0 && (
        <div className="vt-filmstrip" aria-hidden="true">
          {tiles.map((t) => (
            <span key={t.left} style={{ left: t.left, width: t.width, backgroundImage: `url(${strip?.srcs[t.frame]})` }} />
          ))}
        </div>
      )}
      {f.transitionIn?.type && <span className="vt-transition-mark" aria-hidden="true" />}
      {item.type === 'video' && clipPunchTimes(item).map((t) => (
        <span key={t} className="vt-punch-mark" style={{ left: ((t - item.startMs) / 1000) * pxPerSec }} aria-hidden="true" />
      ))}
      {item.type === 'audio' && (
        <div className={`vt-clip-wave${peaks ? ' is-loaded' : ''}`} aria-hidden="true">
          {bars.map((h, i) => <span key={i} style={{ height: `${h}%` }} />)}
        </div>
      )}
      {(item.type === 'text' || item.type === 'audio') && (
        <div className="vt-clip-labels">
          {item.type === 'audio' && <Music size={12} strokeWidth={2.5} aria-hidden="true" />}
          <span className="vt-clip-label">{clipLabel(item)}</span>
        </div>
      )}
      {f.muted && (item.type === 'video' || item.type === 'audio') && (
        <span className="vt-clip-badge" aria-label="Muted"><VolumeX size={11} /></span>
      )}
      {/* Show/hide, at the clip's start: on the selected clip, and always on a hidden one so it can
          come back. Sound has nothing to show. A caption's acts on all the captions (they share a row). */}
      {hasEye && (
        <div className="vt-clip-eye-lane">
        <button
          type="button"
          className={`vt-clip-eye${item.hidden ? ' is-off' : ''}`}
          aria-label={f.autoCaption ? (item.hidden ? 'Show captions' : 'Hide captions') : (item.hidden ? 'Show clip' : 'Hide clip')}
          aria-pressed={Boolean(item.hidden)}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            const store = useEditorStore.getState();
            const clips = f.autoCaption ? store.items.filter((i) => i.type === 'text' && i.autoCaption) : [item];
            clips.forEach((c) => store.updateItem(c.id, { hidden: !item.hidden }));
          }}
        >
          {item.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
        </button>
        </div>
      )}
      {selected && (
        <>
          {trimming && <span className={`vt-clip-length${trimming === 'trim-start' ? ' is-start' : ''}`} aria-hidden="true">{((item.endMs - item.startMs) / 1000).toFixed(1)}s</span>}
          <span className="vt-clip-handle vt-clip-handle--start" onPointerDown={(e) => startDrag(e, 'trim-start')} aria-label="Trim start" />
          <span className="vt-clip-handle vt-clip-handle--end" onPointerDown={(e) => startDrag(e, 'trim-end')} aria-label="Trim end" />
        </>
      )}
    </div>
  );
}
