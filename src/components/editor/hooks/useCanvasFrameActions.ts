import { isColorDark } from '../../../utils/captionLayout';
import { useMemeEditorStore } from '../store/useMemeEditorStore';
import { useEditorUiStore } from '../store/useEditorUiStore';
import type { ChangeEvent } from 'react';
import type { Band } from '../../canvas/layout/canvasLayout';
import type { FieldSetter } from '../store/useMemeEditorStore';

export function useCanvasFrameActions() {
  const setCanvasBgColor = useMemeEditorStore((s) => s.setCanvasBgColor);
  const setCanvasBgGradient = useMemeEditorStore((s) => s.setCanvasBgGradient);
  const setCanvasHeader = useMemeEditorStore((s) => s.setCanvasHeader);
  const setCanvasFooter = useMemeEditorStore((s) => s.setCanvasFooter);
  const setCaptions = useMemeEditorStore((s) => s.setCaptions);
  const updateWatermark = useEditorUiStore((s) => s.updateWatermark);
  const setCanvasFlipX = useMemeEditorStore((s) => s.setCanvasFlipX);
  const pushHistory = useMemeEditorStore((s) => s.pushHistory);
  const canvasHeader = useMemeEditorStore((s) => s.canvasHeader);
  const canvasBgColor = useMemeEditorStore((s) => s.canvasBgColor);
  const canvasFooter = useMemeEditorStore((s) => s.canvasFooter);

  const handleSetCanvasBgColor = (val: string) => {
    setCanvasBgColor(val);
    setCanvasBgGradient(null);
    window.dispatchEvent(new CustomEvent('liveCanvasBgColor', { detail: val }));
    const isDark = isColorDark(val);
    const nextTextColor = isDark ? '#ffffff' : '#000000';

    setCanvasHeader(prev => ({ ...prev, bgColor: val }));
    setCanvasFooter(prev => ({ ...prev, bgColor: val }));

    // Auto adapt text color for header / footer captions to ensure contrast against canvas bg
    setCaptions(prev => prev.map(c => {
      if (c.isHeaderCaption || c.isFooterCaption) {
        if (c.color === '#000000' || c.color === '#ffffff' || c.color === 'black' || c.color === 'white') {
          return { ...c, color: nextTextColor, stroke: 'transparent' };
        }
      }
      return c;
    }));
    pushHistory();
  };

  // A gradient background (two colours, top-left to bottom-right); the bands keep the solid colour.
  const handleSetCanvasBgGradient = (colors: [string, string] | null) => {
    setCanvasBgGradient(colors);
    pushHistory();
  };

  const handleWatermarkImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      updateWatermark('imageUrl', String(ev.target?.result ?? ''));
      updateWatermark('text', ''); // switch to image mode
    };
    reader.readAsDataURL(file);
  };

  // Keyboard shortcuts: Ctrl+Z (undo), Ctrl+Y / Ctrl+Shift+Z (redo), Delete (delete layer), Escape (deselect)
  const handleToggleCanvasFlip = () => {
    setCanvasFlipX((prev) => !prev);
    pushHistory();
  };

  // The header and footer bands: switching one on adds the band alone, no text layer with it, in the
  // other band's colour when that one is on (the two always match), else in its own (black to start);
  // switching it off leaves the layers as they are.
  const setBand = (setter: FieldSetter<Band>, band: Band, on: boolean) => {
    const other = band === canvasHeader ? canvasFooter : canvasHeader;
    const match = on && other?.enabled ? { bgColor: other.bgColor, ownColor: other.ownColor } : {};
    setter({ ...band, enabled: on, ...match });
    pushHistory();
  };
  const handleToggleCanvasHeader = () => setBand(setCanvasHeader, canvasHeader, !canvasHeader.enabled);
  const handleToggleCanvasFooter = () => setBand(setCanvasFooter, canvasFooter, !canvasFooter.enabled);
  // Both on, or both off when both already are.
  const handleToggleCanvasBoth = () => {
    const on = !(canvasHeader.enabled && canvasFooter.enabled);
    const bgColor = canvasBgColor || '#ffffff';
    setCanvasHeader({ ...canvasHeader, enabled: on, ...(on && { bgColor }) });
    setCanvasFooter({ ...canvasFooter, enabled: on, ...(on && { bgColor }) });
    pushHistory();
  };

  return { handleSetCanvasBgColor, handleSetCanvasBgGradient, handleToggleCanvasHeader, handleToggleCanvasFooter, handleToggleCanvasBoth, handleToggleCanvasFlip, handleWatermarkImageUpload };
}
