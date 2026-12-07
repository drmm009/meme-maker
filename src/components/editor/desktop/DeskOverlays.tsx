import { useEffect } from 'react';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { useSelection } from '../panels/selection';
import type { EditorActions } from '../panels/selection';
import CropSheet from '../panels/CropSheet';
import ExportSheet from '../export/ExportSheet';

// What opens over the desktop editor: Export, a card under its button, and Crop, in the middle of the editor.
// A click outside closes either.
export default function DeskOverlays({ actions }: { actions: EditorActions }) {
  const sheet: string | null = useEditorUiStore((s: { sheet: string | null }) => s.sheet);
  const closeSheet = useEditorUiStore((s: { closeSheet: () => void }) => s.closeSheet);
  const { image } = useSelection();
  // Crop is for the selected photo: it goes if the photo does.
  const orphaned = sheet === 'crop' && !image;
  useEffect(() => {
    if (orphaned) closeSheet();
  }, [orphaned, closeSheet]);

  if (orphaned || (sheet !== 'export' && sheet !== 'crop')) return null;
  return (
    <div className={`ie-panels ie-panels--sheet ie-panels--over de-over${sheet === 'crop' ? ' de-over--crop' : ''}`}>
      {sheet === 'crop' ? <CropSheet onClose={closeSheet} /> : <ExportSheet actions={actions} onClose={closeSheet} />}
      {/* After the sheet, so it's still there when the closing sheet's copy takes a fading copy of it. */}
      <div className="ie-panels-dim" aria-hidden="true" data-sheet-dim="" onClick={closeSheet} />
    </div>
  );
}
