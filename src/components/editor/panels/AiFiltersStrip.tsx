import { ScanFace } from 'lucide-react';
import { ToolStrip } from '../../ui';
import type { StripItem } from '../../ui';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { useSelection } from './selection';
import type { EditorActions } from './selection';
import { AiCaptionIcon, BackgroundIcon, FiltersIcon } from './editorIcons';
import { FACE_SWAP } from '../../../utils/features';

// The AI tab's strip: Filters, Background (blur & removal), AI Caption (AiCaptionSheet), Face Swap.
export default function AiFiltersStrip({ actions }: { actions: EditorActions }) {
  const sheet: string | null = useEditorUiStore((s: { sheet: string | null }) => s.sheet);
  const openSheet = useEditorUiStore((s: { openSheet: (sheet: string, focus?: string | null) => void }) => s.openSheet);
  const closeSheet = useEditorUiStore((s: { closeSheet: () => void }) => s.closeSheet);
  const { image } = useSelection();

  const items: StripItem[] = [
    { id: 'filters', label: 'Filters', title: 'Photo filters and adjustments', Icon: FiltersIcon, active: sheet === 'filters' },
    {
      id: 'background',
      label: 'Background',
      title: 'Background blur and background removal',
      Icon: BackgroundIcon,
      active: sheet === 'background',
    },
    { id: 'caption', label: 'AI Caption', title: 'Write or shuffle the caption, and its look', Icon: AiCaptionIcon, active: sheet === 'aiCaption' },
    ...(FACE_SWAP ? [{ id: 'faceswap', label: 'Face Swap', title: 'Swap faces with another photo using AI', Icon: ScanFace }] : []),
  ];

  const onSelect = (id: string) => {
    if (id === 'faceswap') {
      if (image) actions.handleStartMorphFace(image);
      else actions.setShowFaceMorphModal(true);
    } else if (id === 'background') {
      if (sheet === 'background') closeSheet();
      else openSheet('background');
    } else if (id === 'caption') {
      if (sheet === 'aiCaption') closeSheet();
      else openSheet('aiCaption');
    }
    else if (id === 'filters') {
      if (sheet === 'filters') closeSheet();
      else openSheet('filters');
    }
  };

  return <ToolStrip ariaLabel="AI and filter tools" layout="stacked" items={items} onSelect={onSelect} />;
}
