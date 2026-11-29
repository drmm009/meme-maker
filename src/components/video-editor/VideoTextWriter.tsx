// The video editor's writing mode: the image editor's (editor/panels/TextWriter's WritingMode, its
// pill of text tools and their panels) on a text clip. Opened by Add Text (AddMedia), the text's
// Edit on the clip tools (ToolRail) and a tap on the text already selected on the preview
// (CanvasText), through videoWriter's openVideoWriter. Sizes are in stage units (the 800-wide stage, a new text
// at 100), fonts the video editor's list (videoFonts), and there's no full-width banner box.
// Every change saves straight to the clip; the store keeps a burst of them as one undo step.
import { useEffect } from 'react';
import { WritingMode } from '../editor/panels/TextWriter';
import type { TextCaption } from '../editor/panels/TextControls';
import { useEditorStore } from '../../store/useVideoEditorStore';
import { setVideoFonts, useVideoFonts } from './videoFonts';
import { closeVideoWriter, useVideoWriter } from './videoWriter';

const SIZE_RANGE: [number, number] = [16, 300];
// A new text (100) shows at 40px while it is written.
const PREVIEW_SCALE = 0.4;

type Clip = { id: string; type: string } & Record<string, unknown>;

export default function VideoTextWriter() {
  const writingId = useVideoWriter((s) => s.writingId);
  const item = useEditorStore((s: { items: Clip[] }) => s.items.find((i) => i.id === writingId && i.type === 'text')) || null;
  const fonts = useVideoFonts((s) => s.fonts);

  // The writer closes if its text goes away (undo, delete).
  useEffect(() => {
    if (writingId && !item) closeVideoWriter();
  }, [writingId, item]);

  const update = (patch: Record<string, unknown>) => {
    if (writingId) useEditorStore.getState().updateItem(writingId, patch);
  };

  return (
    <WritingMode
      caption={item as unknown as TextCaption | null}
      onText={(text) => update({ text })}
      onSet={update}
      onDone={(text) => {
        if (!writingId) return;
        closeVideoWriter();
        if (!text) useEditorStore.getState().removeItem(writingId);
      }}
      sizeRange={SIZE_RANGE}
      previewScale={PREVIEW_SCALE}
      fonts={{ list: fonts, onChange: setVideoFonts }}
      banner={false}
    />
  );
}
