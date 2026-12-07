import { Minus, Plus } from 'lucide-react';

const STEP = 1.25;

// The desktop editor's zoom, at the canvas's bottom right: out, the zoom (click it for fit) and in. Fit is the
// whole meme in view; ctrl + wheel zooms too.
export default function ZoomBar({ zoom, max, onZoom, onFit }: { zoom: number; max: number; onZoom: (factor: number) => void; onFit: () => void }) {
  const fit = zoom <= 1.01;
  return (
    <div className="de-zoom" role="group" aria-label="Zoom">
      <button type="button" aria-label="Zoom out" title="Zoom out" disabled={fit} onClick={() => onZoom(1 / STEP)}><Minus size={15} strokeWidth={2.2} /></button>
      <button type="button" className="de-zoom-fit" aria-label="Zoom back to fit" title="Fit the meme in view" disabled={fit} onClick={onFit}>{fit ? 'Fit' : `${Math.round(zoom * 100)}%`}</button>
      <button type="button" aria-label="Zoom in" title="Zoom in (Ctrl + scroll)" disabled={zoom >= max} onClick={() => onZoom(STEP)}><Plus size={15} strokeWidth={2.2} /></button>
    </div>
  );
}
