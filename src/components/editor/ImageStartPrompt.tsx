import type { ChangeEvent } from 'react';
import { ImagePlus, LayoutTemplate, Sticker, Type } from 'lucide-react';
import CanvasStartPrompt from '../ui/CanvasStartPrompt';
import { useMemeEditorStore, type EditorTemplate } from './store/useMemeEditorStore';
import type { MemeCaption } from '../../model/memeDocument';
import { useEditorUiStore } from './store/useEditorUiStore';
import { inkFor } from '../../utils/inkFor';

// A caption's place: in the picture, or in a header or footer bar.
type Placed = Pick<MemeCaption, 'isHeaderCaption' | 'isFooterCaption' | 'hasCustomPos'>;

// A blank canvas's first step, on the canvas's image area (CanvasStage's .ie-image-area, so a
// caption layout's header and footer bars stay clear): add a photo, or start with text (a caption in
// the middle of the picture, selected for typing), a template or stickers. It shows on a blank canvas (not a multi-panel one, whose panels have cards of their own)
// with no photo, sticker or drawing and no text on the picture beyond the template's own (a caption
// layout's bar captions don't count either way, until one is dragged out of its bar onto the
// picture), while no sheet is open. A social card (tweet, Instagram post, WhatsApp chat) is the meme
// itself, so a canvas with one is never blank.
const inPicture = (c: Placed) => (!c.isHeaderCaption && !c.isFooterCaption) || Boolean(c.hasCustomPos);
const isSocialCard = (c: Pick<MemeCaption, 'isTweetCard' | 'isInstagramCard' | 'isWhatsAppCard'>) => Boolean(c.isTweetCard || c.isInstagramCard || c.isWhatsAppCard);
const startingText = (t: EditorTemplate | null | undefined) => {
  const own = t?.defaultCaptions || t?.captions;
  return own ? own.filter(inPicture).length : 2;
};
export default function ImageStartPrompt({ onPhoto }: { onPhoto: (e: ChangeEvent<HTMLInputElement>) => void }) {
  const blank = useMemeEditorStore((s) => Boolean(s.activeTemplate?.canvasOnly) && !s.activeTemplate?.isNativeLayout);
  const empty = useMemeEditorStore((s) =>
    !s.imageLayers?.length && !s.stickers?.length && !s.drawings?.length
    // Text on the picture, against the starting text there: the template's own, or (a template
    // without any) the editor's TOP TEXT and BOTTOM TEXT.
    && (s.captions || []).filter(inPicture).length <= startingText(s.activeTemplate)
    && !(s.captions || []).some(isSocialCard));
  const bg = useMemeEditorStore((s) => (s.canvasBgGradient ? undefined : s.canvasBgColor));
  const sheet = useEditorUiStore((s) => s.sheet);
  const mode = useEditorUiStore((s) => s.mode);
  const openSheet = useEditorUiStore((s) => s.openSheet);
  const captions = useMemeEditorStore((s) => s.captions);
  const stickers = useMemeEditorStore((s) => s.stickers);
  const imageLayers = useMemeEditorStore((s) => s.imageLayers);
  const setCaptions = useMemeEditorStore((s) => s.setCaptions);
  const setActiveLayerId = useMemeEditorStore((s) => s.setActiveLayerId);
  const pushHistory = useMemeEditorStore((s) => s.pushHistory);

  if (!blank || !empty || sheet || mode !== 'full') return null;

  // A caption in the middle of the picture, its box a quarter of the canvas wide, selected so it can be typed into.
  const addText = () => {
    const maxZ = Math.max(-1, ...[...(captions || []), ...(stickers || []), ...(imageLayers || [])].map((l) => l.zIndex ?? -1));
    const cap: MemeCaption = {
      id: `cap-start-${Date.now()}`,
      text: 'TEXT',
      x: 0.5,
      y: 0.5,
      fontSize: 64,
      color: '#ffffff',
      stroke: '#000000',
      align: 'center',
      fontFamily: 'Impact, sans-serif',
      rotation: 0,
      width: 0.25,
      hasCustomWidth: true,
      zIndex: maxZ + 1,
    };
    setCaptions([...(captions || []), cap]);
    setActiveLayerId(cap.id);
    pushHistory();
  };
  return (
    <CanvasStartPrompt
      title="Start your meme"
      ink={inkFor(bg)}
      primary={{ id: 'photo', label: 'Add a photo', Icon: ImagePlus, accept: 'image/*,video/*', onFile: onPhoto }}
      hint={captions?.length ? 'Then tap the captions to write your joke.' : 'Then add your text on top.'}
      secondary={[
        { id: 'text', label: 'Text', Icon: Type, onPick: addText },
        { id: 'templates', label: 'Templates', Icon: LayoutTemplate, onPick: () => openSheet('templates') },
        { id: 'stickers', label: 'Stickers', Icon: Sticker, onPick: () => openSheet('stickers') },
      ]}
    />
  );
}
