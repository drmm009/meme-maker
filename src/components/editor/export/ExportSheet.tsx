import { useEffect, useRef, useState } from 'react';
import { Download, Share2, Copy, Save, X, PenLine, FolderHeart } from 'lucide-react';
import { Sheet, Row, Slider, SegmentedControl, Switch } from '../../ui';
import { useEditorUiStore, useEditorUiStoreApi } from '../store/useEditorUiStore';
import { showNote } from '../note';
import { useMemeEditorStore } from '../store/useMemeEditorStore';
import { isPlaceholder } from '../sampleText';
import { recordTemplateEvent } from '../../../services/backend/catalog';
import { downloadImageHelper } from '../../../utils/downloadHelper';
import { canShareFile } from '../../../utils/shareFile';
import { triggerConfetti } from '../hooks/useExport';
import { fileNameFor, formatBytes, outputSize } from './exportImage';
import { isMotionFormat, motionDuration, motionSize } from './motionExport';
import type { ExportFormat, ExportPrefs, ExportWidth } from './exportImage';
import type { EditorActions } from '../panels/selection';

const FORMATS: { value: ExportFormat; label: string }[] = [
  { value: 'png', label: 'PNG' },
  { value: 'jpeg', label: 'JPG' },
  { value: 'webp', label: 'WebP' },
];
const MOTION_FORMATS: { value: ExportPrefs['format']; label: string }[] = [
  { value: 'gif', label: 'GIF' },
  { value: 'mp4', label: 'MP4' },
];
const TYPE_LABEL: Record<string, string> = { 'image/png': 'PNG', 'image/jpeg': 'JPG', 'image/webp': 'WebP' };

// Export: pick the format (PNG, JPG, WebP; GIF or MP4 when a GIF or video layer moves), quality
// and size, name the file, see what the file will be, then download, share, copy or save it to the gallery.
export default function ExportSheet({ actions, onClose }: { actions: EditorActions; onClose: () => void }) {
  const prefs = useEditorUiStore((s) => s.exportPrefs);
  const setExportPrefs = useEditorUiStore((s) => s.setExportPrefs);
  const [name, setName] = useState<string>(() => actions.memeName?.() || '');
  const [info, setInfo] = useState<{ bytes: number; type: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // 0..1 while a GIF or MP4 renders.
  const [progress, setProgress] = useState<number | null>(null);
  const cancelled = useRef(false);
  const { w, h } = actions.canvasSize();
  const loops: number[] | null = actions.motionLoops?.() || null;
  const moving = Boolean(loops?.length);
  // A meme that moves opens on MP4, or the GIF chosen last: a still of it is a choice to make, not to find out about
  // afterwards. A remembered GIF or MP4 means PNG on one that doesn't.
  const [still, setStill] = useState(false);
  const format = moving
    ? isMotionFormat(prefs.format) ? prefs.format : still ? prefs.format : 'mp4'
    : isMotionFormat(prefs.format) ? 'png' : prefs.format;
  const motion = isMotionFormat(format) ? format : null;
  const size = motion ? motionSize(w, h, motion, prefs.width) : outputSize(w, h, prefs.width);
  const set = (patch: Partial<ExportPrefs>) => setExportPrefs({ ...prefs, ...patch });
  const pickFormat = (f: ExportPrefs['format']) => {
    setStill(!isMotionFormat(f));
    set({ format: f });
  };
  const ui = useEditorUiStoreApi();
  // (No Share where the browser can't: it would only be a second Download.)
  const [shareable] = useState(() => canShareFile(new File([''], 'meme.png', { type: 'image/png' })));
  const sticker = useEditorUiStore((s) => s.mode) === 'sticker';
  // The template this meme started from, for the catalog's use counts.
  const templateId = useMemeEditorStore((s) => s.activeTemplate?.id);
  const ext = motion || (format === 'jpeg' ? 'jpg' : format);
  // Texts still only asking for words stay out of the picture (canvas/render/renderScene), which is said here.
  const unwritten = useMemeEditorStore((s) => s.captions.filter(isPlaceholder).length);
  const leftOut = unwritten === 1 ? 'One text has no words of yours yet, so it is left out.' : `${unwritten} texts have no words of yours yet, so they are left out.`;

  // What the file will be like with these choices (GIFs and MP4s only once they are made).
  useEffect(() => {
    let alive = true;
    setInfo(null);
    if (motion) return undefined;
    const timer = setTimeout(() => {
      actions.exportBlob({ ...prefs, format }).then((b: Blob) => alive && setInfo({ bytes: b.size, type: b.type })).catch(() => {});
    }, 150);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
    // Re-measure when the choices change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [format, prefs.quality, prefs.width, prefs.transparent]);

  const widths: { value: string; label: string }[] = [
    { value: 'full', label: `${w} px` },
    ...([720, 480] as const).filter((n) => n < w).map((n) => ({ value: String(n), label: `${n} px` })),
  ];

  // Copy: Safari only lets a tap write to the clipboard if the write starts during the tap, so the
  // clipboard gets the picture as a promise straight away, before it is made.
  const copy = async () => {
    setBusy(true);
    try {
      if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) throw new Error('No clipboard');
      const png: Promise<Blob> = actions.exportBlob({ ...prefs, format: 'png' });
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      recordTemplateEvent(templateId, 'export');
      triggerConfetti();
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') {
        console.warn('[export] copy', e);
        showNote(ui, "Couldn't copy it here. Download it instead.", true);
      }
    } finally {
      setBusy(false);
    }
  };

  const run = async (what: 'download' | 'share') => {
    setBusy(true);
    cancelled.current = false;
    try {
      let blob: Blob;
      if (motion) {
        setProgress(0);
        blob = await actions.exportMotion({ ...prefs, format: motion }, setProgress, () => cancelled.current);
      } else {
        blob = await actions.exportBlob({ ...prefs, format });
      }
      const fileName = fileNameFor(name.trim() || actions.memeName() || (sticker ? 'sticker' : 'meme'), blob.type);
      if (what === 'share') {
        const file = new File([blob], fileName, { type: blob.type });
        const shareTitle = name.trim() || actions.memeName() || 'Check out this meme!';
        await navigator.share({ title: shareTitle, text: 'Check out this meme! 😂', files: [file] });
      } else if (!await downloadImageHelper(blob, fileName)) {
        return;
      }
      recordTemplateEvent(templateId, 'export');
      triggerConfetti();
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') {
        console.warn('[export]', e);
        showNote(ui, motion ? `Couldn't make the ${motion.toUpperCase()}. Try the other one, or a still.` : `Couldn't ${what} it. Try a smaller size.`, true);
      }
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const typeLabel = info ? TYPE_LABEL[info.type] || 'PNG' : TYPE_LABEL[`image/${format}`];
  const fellBack = info && info.type !== `image/${format}`;
  const seconds = motion && loops ? (motionDuration(loops, motion) / 1000).toFixed(1).replace(/\.0$/, '') : '';

  // A sticker: just its file, see-through PNG or WebP at WhatsApp's 512px or full size, and the
  // ways to save it, Download first.
  if (sticker) {
    return (
      <Sheet Icon={Download} title="Export" onClose={onClose} className="ie-sticker-export">
        <div className="ie-export-name-wrap">
          <label className="ie-export-name-label">
            <PenLine size={15} className="ie-export-name-icon" aria-hidden="true" />
            <input
              type="text"
              className="ie-export-name-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Sticker name"
              aria-label="Sticker name"
              maxLength={60}
            />
            {name ? (
              <button
                type="button"
                className="ie-export-name-clear"
                onClick={() => setName('')}
                aria-label="Clear file name"
                title="Clear"
              >
                <X size={14} />
              </button>
            ) : null}
            <span className="ie-export-name-ext">.{ext}</span>
          </label>
        </div>
        <div className="ie-sticker-export-opts">
          <SegmentedControl ariaLabel="File format" variant="fill" value={format} options={FORMATS.filter((f) => f.value !== 'jpeg')} onChange={(f) => set({ format: f })} />
          <SegmentedControl ariaLabel="Image width" variant="fill" value={prefs.width === 512 ? '512' : 'full'} options={[{ value: '512', label: '512 px' }, { value: 'full', label: `${w} px` }]} onChange={(v) => set({ width: v === 'full' ? 'full' : 512 })} />
        </div>
        {unwritten > 0 && <p className="ie-sticker-export-info">{leftOut}</p>}
        <p className="ie-sticker-export-info" aria-live="polite">
          {`${typeLabel} · ${size.w} × ${size.h} · ${info ? `≈ ${formatBytes(info.bytes)}` : 'measuring…'}`}
        </p>
        <div className="ie-sticker-export-actions">
          <button type="button" className="ie-sticker-export-download" disabled={busy} onClick={() => run('download')} aria-label="Download">
            <Download size={18} strokeWidth={2.2} aria-hidden="true" />
            Download
          </button>
          {shareable && (
            <button type="button" className="ui-icon-btn ie-sticker-export-icon" disabled={busy} onClick={() => run('share')} title="Share" aria-label="Share">
              <Share2 size={19} />
            </button>
          )}
          <button type="button" className="ui-icon-btn ie-sticker-export-icon" disabled={busy} onClick={copy} title="Copy as PNG" aria-label="Copy">
            <Copy size={19} />
          </button>
          <button type="button" className="ui-icon-btn ie-sticker-export-icon" disabled={busy} onClick={() => actions.saveToGallery?.(name)} title="Save to Gallery" aria-label="Save to Gallery">
            <Save size={19} />
          </button>
        </div>
      </Sheet>
    );
  }

  // The meme's export, kept simple: its name, the format, the size, see-through where it can be, a
  // line saying what the file will be, then Download with Share, Copy and Save beside it.
  return (
    <Sheet Icon={Download} title="Export" onClose={onClose} className="ie-export-sheet">
      <div className="ie-export-form">
        <label className="ie-export-name">
          <input
            type="text"
            className="ie-export-name-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Meme name"
            aria-label="Meme name"
            maxLength={60}
          />
          {name ? (
            <button type="button" className="ie-export-name-clear" onClick={() => setName('')} aria-label="Clear file name" title="Clear">
              <X size={13} strokeWidth={2.6} />
            </button>
          ) : null}
          <span className="ie-export-name-ext">.{ext}</span>
        </label>
        <SegmentedControl ariaLabel="File format" variant="fill" value={format} options={moving ? [...FORMATS, ...MOTION_FORMATS] : FORMATS} onChange={pickFormat} />
        {moving && !motion && <p className="ie-export-note">This is a still. GIF and MP4 keep it moving.</p>}
        {motion !== 'gif' && (
          <SegmentedControl ariaLabel="Image width" variant="fill" value={String(prefs.width)} options={widths} onChange={(v) => set({ width: (v === 'full' ? 'full' : Number(v)) as ExportWidth })} />
        )}
        {!motion && format !== 'png' && (
          <Row label="Quality">
            <Slider label="Quality" min={0.5} max={1} step={0.05} value={prefs.quality} onChange={(quality) => set({ quality })} format={(v) => `${Math.round(v * 100)}%`} />
          </Row>
        )}
        {!motion && format !== 'jpeg' && (
          <Row label="Transparent background" end>
            <Switch label="Transparent background" checked={Boolean(prefs.transparent)} onChange={(transparent) => set({ transparent })} />
          </Row>
        )}
        {unwritten > 0 && <p className="ie-export-note">{leftOut}</p>}
        <p className="ie-export-info" aria-live="polite">
          {motion
            ? `${motion.toUpperCase()} · ${size.w} × ${size.h} · ${seconds} s${motion === 'mp4' ? ' · no sound' : ''}${progress !== null ? ` · making it… ${Math.round(progress * 100)}%` : ''}`
            : `${typeLabel} · ${size.w} × ${size.h} · ${info ? `≈ ${formatBytes(info.bytes)}` : 'measuring…'}`}
          {!motion && fellBack ? ' (this browser can\'t write WebP)' : ''}
        </p>
      </div>
      {/* Download, and beside it Share, Copy and Save (to the gallery) as round icons. */}
      <div className="ie-export-actions ie-export-actions--inline">
        <button type="button" className="ie-export-btn-primary" disabled={busy} onClick={() => run('download')} aria-label="Download">
          <Download size={18} strokeWidth={2.2} aria-hidden="true" />
          <span>Download</span>
        </button>
        {shareable && (
          <button type="button" className="ie-export-icon-btn" disabled={busy} onClick={() => run('share')} aria-label="Share" title="Share">
            <Share2 size={19} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
        {!motion && (
          <button type="button" className="ie-export-icon-btn" disabled={busy} onClick={copy} aria-label="Copy" title="Copy as PNG">
            <Copy size={19} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
        {!motion && (
          <button type="button" className="ie-export-icon-btn" disabled={busy} onClick={() => actions.saveToGallery?.(name)} aria-label="Save to Gallery" title="Save to Gallery">
            <FolderHeart size={19} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
        {progress !== null && (
          <button type="button" className="ie-export-icon-btn ie-export-icon-btn--cancel" onClick={() => { cancelled.current = true; }} aria-label="Cancel" title="Cancel">
            <X size={19} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
      </div>
    </Sheet>
  );
}
