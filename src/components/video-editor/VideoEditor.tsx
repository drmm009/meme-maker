import { useEffect, useRef, useState, type CSSProperties, type DragEvent, type SyntheticEvent } from 'react';
import { useStore } from 'zustand';
import { Share, Play, Pause, SkipBack, Undo2, Redo2, ChevronLeft, ChevronUp, ChevronDown, Check, LoaderCircle } from 'lucide-react';
import CanvasPreview from './CanvasPreview';
import TimelinePanel from './timeline/TimelinePanel';
import ToolRail, { type ToolRailHandle } from './ToolRail';
import AddMedia, { type AddMediaHandle } from './AddMedia';
import VideoTextWriter from './VideoTextWriter';
import { useVideoWriter } from './videoWriter';
import ExportReadyCard from './ExportReadyCard';
import VideoExportSheet from './VideoExportSheet';
import DraftOffer from '../editor/DraftOffer';
import VideoStartArea from './VideoStartArea';
import { reflowPanels } from './preview/previewMath';
import { inSlot, itemCentre, pictureArea } from '../../utils/videoPanels';
import { aspectLabel, fitCanvasToVideo, originalAspect } from './videoCanvas';
import { offerLinkText, parseVideoLink } from '../../utils/videoLink';
import { useEditorStore } from '../../store/useVideoEditorStore';
// FFmpeg's code loads on the first export (and is then kept), not with the editor.
import type { ExportResult } from '../../utils/ffmpegExport';
import { ExportCancelledError, formatEta, type ExportPhase } from '../../utils/exportProgress';
import SizeMenu, { type SizeOption } from '../ui/SizeMenu';
import { useAudioPlaybackSync } from './useAudioPlaybackSync';
import { usePlaybackLoop, togglePlayback, goToStart } from './usePlaybackLoop';
import { useVideoDraft } from './useVideoDraft';
import { loadSavedVideo, restoreProject, saveVideoToStudio, type SavedVideoMeta } from '../../utils/videoDraftStore';
import { formatClock, getContentEnd } from './timeline/timelineMath';
import { withWatermark } from '../../utils/brandCard';
import { timeAgo } from '../../utils/timeLabels';
import { loadVideoFonts } from './videoFonts';
import { DEFAULT_TEXT_LOOK, textBitmap } from '../../utils/textBitmap';
import { DEFAULT_VIDEO_BAND, bandRects, centreInBand, type VideoBand } from '../../utils/videoBands';
import type { LayoutSlot, TextClip } from '../../model/videoProject';
import '../ui/ui.css';
import './video-editor.css';
import { useWideScreen } from '../ui/useWideScreen';
import VideoDeskTools from './desktop/VideoDeskTools';
import VideoInspector from './desktop/VideoInspector';
import DeskTimeline from './desktop/DeskTimeline';
import { useVideoDeskKeys } from './desktop/useVideoDeskKeys';
import { addFiles } from './desktop/addFiles';
import { setVideoTool, TOOL_FOR } from './desktop/videoDesk';
import '../editor/desktop/desk.css';
import './desktop/videoDesk.css';

// What the editor opens with: a layout from Choose Canvas Layout (`category` custom: its panels,
// bars and captions), a video or picture template, or a video saved to My Studio.
export interface VideoEditorTemplate {
  id: string;
  name?: string;
  category?: string;
  type?: string;
  width?: number;
  height?: number;
  slots?: LayoutSlot[];
  layoutId?: string | null;
  videoHeader?: VideoBand;
  videoFooter?: VideoBand;
  savedVideoId?: string | null;
  videoUrl?: string;
  imageUrl?: string;
  thumbnailUrl?: string;
  durationMs?: number;
  // Words and look for its captions; y is a share (0..1) of the canvas's height.
  defaultCaptions?: Partial<TextClip>[];
}

// The canvas shapes, named like the image editor's (where each fits), with an outline w x h.
type VideoSize = SizeOption<string> & { ratio: number };
const VIDEO_SIZES: VideoSize[] = [
  { value: '1:1', ratio: 1, label: '1:1', name: 'Facebook', sub: '1:1', title: 'Square', w: 22, h: 22 },
  { value: '4:3', ratio: 4 / 3, label: '4:3', name: 'Classic', sub: '4:3', title: 'Classic', w: 24, h: 18 },
  { value: '9:16', ratio: 9 / 16, label: '9:16', name: 'Reels & TikTok', sub: '9:16', title: 'Story', w: 16, h: 28 },
  { value: '16:9', ratio: 16 / 9, label: '16:9', name: 'YouTube', sub: '16:9', title: 'Video', w: 30, h: 17 },
];
const sizeIn = (sizes: VideoSize[], ratio: number) => sizes.find((s) => Math.abs(s.ratio - ratio) < 0.01)?.value ?? null;
// The sizes, plus Original (first) when the first video's own shape isn't one of them.
const sizesWith = (original: number | null | undefined): VideoSize[] => {
  if (!original || sizeIn(VIDEO_SIZES, original)) return VIDEO_SIZES;
  const tall = original < 1;
  const label = aspectLabel(original);
  return [{ value: 'original', ratio: original, label, name: 'Original', sub: label, title: 'Original', w: tall ? 28 * original : 28, h: tall ? 28 : 28 / original }, ...VIDEO_SIZES];
};

// Kept in their own components so the per-frame playhead updates don't re-render the editor.
function AudioSync() {
  const items = useEditorStore((s) => s.items);
  useAudioPlaybackSync(items);
  return null;
}

// The timeline runs on past the last clip, but the clock stops at the video's end (0:00 when empty).
function Clock() {
  const playhead = useEditorStore((s) => s.draggingTime ?? s.playhead);
  const end = useEditorStore((s) => getContentEnd(s.items, 0));
  return (
    <div className="vt-clock">
      <span className="vt-clock-now">{formatClock(Math.min(playhead, end))}</span>
      <span className="vt-clock-total"> / {formatClock(end)}</span>
    </div>
  );
}

// Cancel shows only while an export runs, so FFmpeg's code is loaded by then.
const cancelRunningExport = () => {
  void import('../../utils/ffmpegExport').then((m) => m.cancelExport());
};

const changeAspectRatio = (newRatio: number) => {
  const store = useEditorStore.getState();
  const oldRatio = store.canvasAspectRatio;
  // No grid: what's in the picture (between any bars) moves with it, clips and photos keeping their
  // Fit, Fill or Stretch; text in a bar moves with the bar (setCanvasAspectRatio).
  // Which is which is decided before anything moves.
  const reflowArea = !store.layoutSlots?.length && oldRatio && oldRatio !== newRatio;
  const oldH = 800 / oldRatio;
  const from = pictureArea(store.videoHeader, store.videoFooter, 800, oldH);
  const inPicture = new Set(store.items.filter((i) => inSlot(from, itemCentre(i))).map((i) => i.id));
  store.setCanvasAspectRatio(newRatio);
  if (reflowArea) {
    const newH = 800 / newRatio;
    const to = pictureArea(store.videoHeader, store.videoFooter, 800, newH);
    const items = useEditorStore.getState().items.map((i) => (inPicture.has(i.id) ? reflowPanels([i], [from], [to], oldH, newH, { wholeArea: true })[0] : i));
    useEditorStore.setState({ items });
  }
  if (store.layoutSlots?.length) {
    const oldH = 800 / oldRatio;
    const newH = 800 / newRatio;
    const scaleY = newH / oldH;
    const slots = store.layoutSlots.map((slot) => ({ ...slot, y: slot.y * scaleY, height: slot.height * scaleY }));
    // What's in the panels moves with them (clips and photos keep their Fit, Fill or Stretch).
    const items = reflowPanels(useEditorStore.getState().items, store.layoutSlots, slots, oldH, newH);
    useEditorStore.setState({ items });
    store.setLayoutSlots(slots);
  }
};

// A caption layout's captions, each in the middle of its bar (the header bar for one in the top
// half, the footer bar for one below), as text clips.
const addBandCaptions = (template: VideoEditorTemplate) => {
  const store = useEditorStore.getState();
  const stageH = 800 / (store.canvasAspectRatio || 1);
  const [headerBar] = bandRects(template.videoHeader, null, 800, stageH);
  const [footerBar] = bandRects(null, template.videoFooter, 800, stageH);
  for (const cap of template.defaultCaptions || []) {
    const item = { type: 'text' as const, ...DEFAULT_TEXT_LOOK, ...cap };
    const bar = (cap.y ?? 0.5) < 0.5 ? headerBar : footerBar;
    let place = { x: 40, y: Math.round((cap.y ?? 0.5) * stageH) };
    if (bar) {
      try {
        const box = textBitmap(item, 1);
        place = box.boxWidth ? centreInBand({ width: box.boxWidth, height: box.boxHeight }, bar) : { x: 40, y: Math.round(bar.y + bar.height / 4) };
      } catch {
        place = { x: 40, y: Math.round(bar.y + bar.height / 4) };
      }
    }
    store.addItem({ ...item, ...place });
  }
};

const copyFrame = () => {
  const el = document.querySelector<HTMLCanvasElement>('.video-canvas-area canvas');
  el?.toBlob(async (blob) => {
    if (!blob) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    } catch (e) {
      console.warn(e);
    }
  });
};

// A small still of the preview for the video's card in My Studio (the selection box hidden first).
const frameThumbnail = async (maxSide = 320) => {
  useEditorStore.getState().setActiveItem(null);
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const src = document.querySelector<HTMLCanvasElement>('.video-canvas-area canvas');
  if (!src?.width) return '';
  const scale = Math.min(1, maxSide / Math.max(src.width, src.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(src.width * scale));
  c.height = Math.max(1, Math.round(src.height * scale));
  try {
    (c.getContext('2d') as CanvasRenderingContext2D).drawImage(src, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.75);
  } catch {
    return '';
  }
};

interface VideoEditorProps {
  template?: VideoEditorTemplate | null;
  onBack: () => void;
  onSaved?: (meta: SavedVideoMeta) => void;
}

export default function VideoEditor({ template, onBack, onSaved }: VideoEditorProps) {
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const canvasAspectRatio = useEditorStore((s) => s.canvasAspectRatio);
  const sizes = sizesWith(useEditorStore((s) => originalAspect(s.items)));
  const isExporting = useEditorStore((s) => s.isExporting);
  const exportProgress = useEditorStore((s) => s.exportProgress);
  const busy = useEditorStore((s) => s.busy);
  const canUndo = useStore(useEditorStore.temporal, (s) => s.pastStates.length > 0);
  const canRedo = useStore(useEditorStore.temporal, (s) => s.futureStates.length > 0);
  const { undo, redo } = useEditorStore.temporal.getState();

  // The timeline starts closed; the Edit button beside play opens it.
  const [mode, setMode] = useState<'preview' | 'edit'>('preview');
  const [menuOpen, setMenuOpen] = useState(false);
  const [exportDone, setExportDone] = useState(false);
  const [exportFormat, setExportFormat] = useState<'mp4' | 'gif'>('mp4');
  const [exportInfo, setExportInfo] = useState<{ phase: ExportPhase; etaSec: number | null }>({ phase: 'preparing', etaSec: null });
  const [exported, setExported] = useState<ExportResult | null>(null); // the last finished export
  const addRef = useRef<AddMediaHandle>(null);
  const railRef = useRef<ToolRailHandle>(null);
  // The My Studio video this editor saves over (opened from My Studio, or saved once already).
  const savedIdRef = useRef<string | null>(null);
  // From 1024px the editor is laid out for a desktop (desktop/): the same stage, with the tools, the clip's
  // settings and the timeline always round it.
  const desk = useWideScreen();
  const deskRef = useRef(desk);
  deskRef.current = desk;
  useVideoDeskKeys(desk);

  usePlaybackLoop();

  // A video link pasted onto the editor (not into a field) opens Add video > Link and loads it.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const el = e.target;
      if (el instanceof HTMLElement && (el.closest('input, textarea, select') || el.isContentEditable)) return;
      const text = e.clipboardData?.getData('text') || '';
      if (!parseVideoLink(text)) return;
      e.preventDefault();
      offerLinkText(text);
      if (deskRef.current) setVideoTool('media');
      else railRef.current?.openSheet('link');
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, []);

  // Fonts people uploaded (in either editor): registered with the page for the text sheets' font
  // list, then the text drawn again in them.
  useEffect(() => {
    loadVideoFonts();
  }, []);

  // Template hand-off: runs once per template (reading the latest one through a ref).
  const templateRef = useRef(template);
  templateRef.current = template;
  const templateId = template?.id;
  useEffect(() => {
    const template = templateRef.current;
    if (!template?.id) return;
    const store = useEditorStore.getState();
    store.clearItems();
    store.setLayoutSlots(template.slots || []);
    // A grid layout draws its divider lines; a caption layout brings its header and footer bars
    // (both off otherwise).
    store.setLayoutId(template.slots?.length ? template.layoutId || null : null);
    store.setVideoHeader(template.videoHeader || DEFAULT_VIDEO_BAND);
    store.setVideoFooter(template.videoFooter || DEFAULT_VIDEO_BAND);
    store.setVideoFrame(null);
    // A layout from Choose Canvas Layout comes in the shape picked there, which then stays.
    const picked = template.category === 'custom' && (template.width ?? 0) > 0 && (template.height ?? 0) > 0;
    useEditorStore.setState({ canvasShapePicked: picked });
    savedIdRef.current = template.savedVideoId || null;
    if (template.savedVideoId) {
      // A video from My Studio: its project, with its files given fresh URLs.
      loadSavedVideo(template.savedVideoId).then((saved) => {
        if (!saved) return;
        const project = restoreProject(saved.video, saved.media, (blob) => URL.createObjectURL(blob));
        useEditorStore.setState({ watermark: null, videoHeader: DEFAULT_VIDEO_BAND, videoFooter: DEFAULT_VIDEO_BAND, videoFrame: null, ...project, playhead: 0, isPlaying: false, activeItemId: null });
        useEditorStore.temporal.getState().clear();
      }).catch((e) => console.warn('[video] could not open the saved video', e));
      return;
    }
    if (template.category === 'custom') {
      // A layout from Choose Canvas Layout: the canvas takes the shape picked there (a grid's panels
      // were drawn on it), and a caption layout's captions go in its bars.
      if (picked) store.setCanvasAspectRatio((template.width as number) / (template.height as number));
      addBandCaptions(template);
      return;
    }
    if (template.type === 'video') {
      // The canvas takes the template's shape, so the clip fills it.
      fitCanvasToVideo(template.width, template.height);
      store.addItem({
        type: 'video', url: template.videoUrl as string, thumbnailUrl: template.thumbnailUrl, name: template.name,
        durationMs: template.durationMs || 10000, width: template.width, height: template.height
      });
      // Template captions give their words and size; the outline and font are the usual ones.
      (template.defaultCaptions || []).forEach((cap) => store.addItem({ type: 'text', ...DEFAULT_TEXT_LOOK, ...cap }));
    } else {
      store.addItem({ type: 'image', url: template.imageUrl as string, name: template.name });
    }
  }, [templateId]);

  const draft = useVideoDraft();


  // Space plays/pauses, Delete removes the selected clip (not while typing, nor in the writer).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as Element | null)?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (useVideoWriter.getState().writingId) return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayback();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        const { activeItemId, removeItem } = useEditorStore.getState();
        if (activeItemId) removeItem(activeItemId);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleExport = async (format: 'mp4' | 'gif' = 'mp4', resolution = 720) => {
    setMenuOpen(false);
    setExportFormat(format);
    setExportInfo({ phase: 'preparing', etaSec: null });
    const store = useEditorStore.getState();
    store.setIsExporting(true);
    store.setExportProgress(0);
    try {
      const endMs = getContentEnd(store.items || [], store.duration || 7000);
      const { exportVideoFFmpeg } = await import('../../utils/ffmpegExport');
      const result = await exportVideoFFmpeg(
        withWatermark(store.items || [], store.watermark, endMs, store.canvasAspectRatio || 16 / 9),
        endMs,
        store.canvasAspectRatio || 16 / 9,
        store.canvasDimensions || { width: 800, height: 600 },
        store.layoutId,
        (progress, info) => {
          useEditorStore.getState().setExportProgress(progress);
          if (info) setExportInfo(info);
        },
        { format, resolution, backgroundColor: store.backgroundColor, layoutSlots: store.layoutSlots, videoHeader: store.videoHeader, videoFooter: store.videoFooter, videoFrame: store.videoFrame, download: false }
      );
      setExported(result);
      setExportDone(true);
      setTimeout(() => setExportDone(false), 3000);
    } catch (err) {
      if (!(err instanceof ExportCancelledError)) {
        console.error(err);
        alert('Export failed: ' + (err as Error).message);
      }
    } finally {
      useEditorStore.getState().setIsExporting(false);
      useEditorStore.getState().setExportProgress(0);
    }
  };

  // Saves the project (and the exported file, from the ready card) to My Studio, over the same
  // video when this one was saved or opened from there before.
  const saveToStudio = async (exportBlob: Blob | null = null) => {
    setMenuOpen(false);
    const store = useEditorStore.getState();
    if (!store.items.length) return;
    store.setBusy('Saving to My Studio…');
    try {
      const meta = await saveVideoToStudio(useEditorStore.getState(), {
        id: savedIdRef.current,
        thumbnail: await frameThumbnail(),
        durationMs: getContentEnd(store.items, 0),
        exportBlob,
      });
      savedIdRef.current = meta.id;
      onSaved?.(meta);
      useEditorStore.getState().setBusy('Saved to My Studio');
    } catch (e) {
      console.error(e);
      useEditorStore.getState().setBusy('Couldn’t save. Try again.');
    }
    setTimeout(() => {
      const { busy, setBusy } = useEditorStore.getState();
      if (busy && !busy.endsWith('…')) setBusy(null);
    }, 2200);
  };

  const deselectOnBackground = (e: SyntheticEvent) => {
    if (e.target === e.currentTarget) useEditorStore.getState().setActiveItem(null);
  };

  // Undo and redo: in the top bar, or in the play row while the timeline is open.
  const history = (
    <div className="vt-history">
      <button type="button" className="vt-icon-btn" onClick={() => undo()} disabled={!canUndo} aria-label="Undo" title="Undo"><Undo2 size={19} /></button>
      <button type="button" className="vt-icon-btn" onClick={() => redo()} disabled={!canRedo} aria-label="Redo" title="Redo"><Redo2 size={19} /></button>
    </div>
  );

  // What the empty canvas's start card asks for: a file, or on a desktop the panel it's in.
  const startWith = (kind: string) => {
    if (desk && TOOL_FOR[kind] && kind !== 'video') setVideoTool(TOOL_FOR[kind]);
    else if (kind === 'link') railRef.current?.openSheet('link');
    else addRef.current?.open(kind);
  };

  // The parts both layouts have.
  const sizeMenu = <SizeMenu align={desk ? 'center' : 'end'} sizes={sizes} value={sizeIn(sizes, canvasAspectRatio)} onPick={(v) => { const size = sizes.find((s) => s.value === v); if (size) changeAspectRatio(size.ratio); }} />;
  const exportButton = (
    <button
      type="button"
      className="ui-btn-accent vt-export-btn"
      onClick={() => setMenuOpen((o) => !o)}
      disabled={isExporting || Boolean(busy)}
      aria-label="Export"
      aria-expanded={menuOpen}
    >
      {exportDone ? <Check size={17} strokeWidth={2.5} aria-hidden="true" /> : <Share size={16} strokeWidth={2.4} aria-hidden="true" />}
      Export
    </button>
  );
  const playButtons = (
    <div className="vt-play-wrap">
      <button type="button" className="vt-to-start" onClick={goToStart} aria-label="Back to start" title="Back to start">
        <SkipBack size={16} fill="currentColor" aria-hidden="true" />
      </button>
      <button type="button" className="vt-play" onClick={togglePlayback} aria-label={isPlaying ? 'Pause' : 'Play'}>
        {isPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" style={{ marginLeft: 2 }} />}
      </button>
    </div>
  );
  const frame = (
    <div
      className="vt-stage-frame video-canvas-area"
      style={{ '--canvas-aspect-ratio': canvasAspectRatio } as CSSProperties}
      onPointerDown={deselectOnBackground}
    >
      <CanvasPreview>
        <VideoStartArea open={desk || mode === 'preview'} onPick={startWith} />
      </CanvasPreview>
    </div>
  );
  const overlays = (
    <>
      {busy && (
        <div className="vt-busy" role="status">
          {/…$/.test(busy) && <LoaderCircle size={16} className="vt-spin" aria-hidden="true" />}
          <span>{busy}</span>
        </div>
      )}

      {draft.offer && (
        <DraftOffer
          className="vt-draft"
          title="Continue editing?"
          details={[`${draft.offer.clips} ${draft.offer.clips === 1 ? 'clip' : 'clips'}`, timeAgo(draft.offer.savedAt)]}
          onRestore={() => draft.restore()}
          older={draft.older.map((d) => ({ id: d.id, details: [`${d.clips} ${d.clips === 1 ? 'clip' : 'clips'}`, timeAgo(d.savedAt)] }))}
          onRestoreOlder={(id) => draft.restore(id)}
          onDeleteOlder={(id) => draft.remove(id)}
          onDismiss={draft.dismiss}
        />
      )}

      {/* Export: a sheet from the bottom over the whole editor (VideoExportSheet). */}
      {menuOpen && (
        <VideoExportSheet
          durationMs={getContentEnd(useEditorStore.getState().items, 0)}
          onExport={(format, resolution) => handleExport(format, resolution)}
          onSave={() => saveToStudio()}
          onCopyFrame={copyFrame}
          onClose={() => setMenuOpen(false)}
        />
      )}
      {exported && !isExporting && <ExportReadyCard result={exported} onClose={() => setExported(null)} onSaveToStudio={() => saveToStudio(exported.blob)} />}

      {isExporting && (
        <div className="vt-export-overlay" role="status">
          <div className="vt-export-ring" style={{ '--p': Math.round(exportProgress) } as CSSProperties}>
            <span>{Math.round(exportProgress)}%</span>
          </div>
          <p className="vt-export-phase">
            {exportInfo.phase === 'preparing'
              ? 'Preparing your media…'
              : exportFormat === 'gif' ? 'Making your GIF…' : 'Rendering your video…'}
          </p>
          <p className="vt-export-eta">{formatEta(exportInfo.etaSec) || ' '}</p>
          <button type="button" className="vt-export-cancel" onClick={cancelRunningExport}>Cancel</button>
        </div>
      )}
    </>
  );

  if (desk) {
    const dropFiles = (e: DragEvent) => {
      if (!e.dataTransfer?.files?.length) return;
      e.preventDefault();
      addFiles(e.dataTransfer.files);
    };
    return (
      <div className="vt-editor vt-desk meme-editor--desk ui-theme" onDragOver={(e) => e.preventDefault()} onDrop={dropFiles}>
        <AudioSync />
        <header className="ui-topbar de-topbar">
          <div className="de-topbar-start">
            <button type="button" className="de-icon-btn" onClick={onBack} aria-label="Back" title="Back"><ChevronLeft size={20} strokeWidth={2.2} /></button>
            <h1 className="de-topbar-name">{template?.name && template.category !== 'custom' ? template.name : 'New video'}</h1>
            <span className="de-topbar-rule" aria-hidden="true" />
            <button type="button" className="de-icon-btn" onClick={() => undo()} disabled={!canUndo} aria-label="Undo" title="Undo (Ctrl+Z)"><Undo2 size={18} /></button>
            <button type="button" className="de-icon-btn" onClick={() => redo()} disabled={!canRedo} aria-label="Redo" title="Redo (Ctrl+Y)"><Redo2 size={18} /></button>
          </div>
          {sizeMenu}
          <div className="de-topbar-end">{exportButton}</div>
        </header>
        <VideoDeskTools onAddText={() => addRef.current?.open('text')} />
        <section className="vt-stage" onPointerDown={deselectOnBackground}>
          {frame}
          {overlays}
        </section>
        <VideoInspector />
        <DeskTimeline onAdd={(section) => (section === 'text' ? addRef.current?.open('text') : section === 'video' || section === 'image' ? addRef.current?.open(section === 'image' ? 'photo' : 'video') : setVideoTool(TOOL_FOR[section]))}>
          <div className="vtd-transport">
            {playButtons}
            <Clock />
          </div>
        </DeskTimeline>
        <AddMedia ref={addRef} />
      </div>
    );
  }

  return (
    <div className={`vt-editor ui-theme is-${mode}`}>
      <AudioSync />

      <section className="vt-stage" onPointerDown={deselectOnBackground}>
        {frame}

        <button type="button" className="ui-icon-btn ui-topbar-back vt-back" onClick={onBack} aria-label="Back" title="Back">
          <ChevronLeft size={22} strokeWidth={2.3} />
        </button>

        {/* Undo and redo, then the canvas size, then Export. While the timeline is open the whole top
            bar steps away to give the canvas the room (undo and redo move to the play row). */}
        <div className="vt-top-actions">
          {mode === 'preview' && history}
          {mode === 'preview' && (
            <div className="vt-ratio">
              {sizeMenu}
            </div>
          )}
          <div className="vt-export">
            {exportButton}
          </div>
        </div>

        {overlays}
      </section>

      <div className="vt-transport">
        <Clock />
        {/* Play in the middle, a small Back to start beside it (outside the row's flow, so play stays centred). */}
        {playButtons}
        {/* Opens the timeline up out of the bottom bar, and puts it away again: with it open, just a
            chevron (Done) after undo and redo, the top bar being away. */}
        <div className="vt-transport-end">
          {mode === 'edit' && history}
          <button type="button" className={`vt-mode-btn${mode === 'edit' ? ' is-edit' : ''}`} onClick={() => { setMenuOpen(false); setMode(mode === 'edit' ? 'preview' : 'edit'); }}
            aria-expanded={mode === 'edit'} title={mode === 'edit' ? 'Done' : undefined}>
            <span className={mode === 'edit' ? 'vt-sr' : undefined}>{mode === 'edit' ? 'Done' : 'Edit'}</span>
            {mode === 'edit' ? <ChevronDown size={20} strokeWidth={2.5} aria-hidden="true" /> : <ChevronUp size={19} strokeWidth={2.5} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* One panel: the timeline opens up out of the bottom bar. */}
      <div className="vt-deck">
        <div className="vt-timeline-wrap" aria-hidden={mode !== 'edit'}>
          <TimelinePanel onAddVideo={() => addRef.current?.open('video')} onAdd={(section) => railRef.current?.openAdd(section)} />
        </div>
        <ToolRail ref={railRef} timelineOpen={mode === 'edit'} onAdd={(kind) => addRef.current?.open(kind)} />
      </div>
      <AddMedia ref={addRef} />
      <VideoTextWriter />
    </div>
  );
}
