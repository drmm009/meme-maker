import { ToolStrip } from '../../ui';
import type { StripItem } from '../../ui';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { useSelection } from './selection';
import type { EditorActions } from './selection';
import { BackgroundArt, CaptionArt, FaceSwapArt, FiltersArt } from '../tools/toolArt';
import { useMemePicture } from '../tools/memePicture';
import { FACE_SWAP } from '../../../utils/features';

// The AI tab's strip: Filters, Background (blur & removal), AI Caption (AiCaptionSheet), Face Swap; each shown on the
// meme's own picture.
export default function AiFiltersStrip({ actions }: { actions: EditorActions }) {
  const sheet = useEditorUiStore((s) => s.sheet);
  const openSheet = useEditorUiStore((s) => s.openSheet);
  const closeSheet = useEditorUiStore((s) => s.closeSheet);
  const { image } = useSelection();
  const picture = useMemePicture();

  const items: StripItem[] = [
    { id: 'filters', label: 'Filters', title: 'Photo filters and adjustments', icon: <FiltersArt picture={picture} />, active: sheet === 'filters' },
    {
      id: 'background',
      label: 'Background',
      title: 'Background blur and background removal',
      icon: <BackgroundArt picture={picture} />,
      active: sheet === 'background',
    },
    { id: 'caption', label: 'AI Caption', title: 'Write or shuffle the caption, and its look', icon: <CaptionArt picture={picture} />, active: sheet === 'aiCaption' },
    ...(FACE_SWAP ? [{ id: 'faceswap', label: 'Face Swap', title: 'Swap faces with another photo using AI', icon: <FaceSwapArt /> }] : []),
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
