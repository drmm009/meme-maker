import { useState } from 'react';
import { Copy, Download, FolderHeart, Share } from 'lucide-react';
import { SegmentedControl, Sheet } from '../ui';
import { formatClock } from './timeline/timelineMath';

type Format = 'mp4' | 'gif';
type Resolution = 720 | 1080;

const FORMATS: { value: Format; label: string }[] = [
  { value: 'mp4', label: 'Video' },
  { value: 'gif', label: 'GIF' },
];
const RESOLUTIONS: { value: string; label: string }[] = [
  { value: '720', label: '720p' },
  { value: '1080', label: '1080p HD' },
];

// The video editor's Export, as the image editor's (export/ExportSheet), simple and quiet: a sheet
// from the bottom on a dim over the whole screen (the top bar too) that closes it. Video or GIF, a
// video's 720p or 1080p HD, a muted line saying what the file will be, then Export (the file is made
// and its ready card offers Share and Download) with Save to My Studio and Copy this frame beside it
// as round icons. Styles: video-editor.css (.vt-export-layer) over panels.css's export rules.
export default function VideoExportSheet({ durationMs, onExport, onSave, onCopyFrame, onClose }: {
  durationMs: number;
  onExport: (format: Format, resolution: Resolution) => void;
  onSave: () => void;
  onCopyFrame: () => void;
  onClose: () => void;
}) {
  const [format, setFormat] = useState<Format>('mp4');
  const [resolution, setResolution] = useState<Resolution>(720);
  const length = formatClock(durationMs);
  const gif = format === 'gif';

  return (
    <div className="vt-export-layer de-over">
      <div className="vt-export-dim" aria-hidden="true" onClick={onClose} />
      <Sheet Icon={Share} title="Export" onClose={onClose} className="ie-export-sheet vt-export-sheet">
        <div className="ie-export-form">
          <SegmentedControl ariaLabel="Export as" variant="fill" value={format} options={FORMATS} onChange={(v: Format) => setFormat(v)} />
          {!gif && (
            <SegmentedControl ariaLabel="Video quality" variant="fill" value={String(resolution)} options={RESOLUTIONS} onChange={(v: string) => setResolution(Number(v) as Resolution)} />
          )}
          <p className="ie-export-info" aria-live="polite">
            {gif ? `GIF · ${length} · loops, no sound` : `MP4 · ${resolution}p · ${length} · ${resolution === 720 ? 'faster' : 'sharper, slower'}`}
          </p>
        </div>
        <div className="ie-export-actions ie-export-actions--inline">
          <button type="button" className="ie-export-btn-primary" onClick={() => onExport(format, resolution)}>
            <Download size={18} strokeWidth={2.2} aria-hidden="true" />
            <span>{gif ? 'Export GIF' : 'Export video'}</span>
          </button>
          <button type="button" className="ie-export-icon-btn" onClick={onSave} aria-label="Save to My Studio" title="Save to My Studio">
            <FolderHeart size={19} strokeWidth={2} aria-hidden="true" />
          </button>
          <button type="button" className="ie-export-icon-btn" onClick={() => { onCopyFrame(); onClose(); }} aria-label="Copy this frame" title="Copy this frame">
            <Copy size={19} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </Sheet>
    </div>
  );
}
