import { useMemeEditorStore, type EditorTemplate } from '../store/useMemeEditorStore';
import { useEditorUiStore } from '../store/useEditorUiStore';
import type { MemeCaption } from '../../../model/memeDocument';

// A caption's place: in the picture, or in a header or footer bar.
type Placed = Pick<MemeCaption, 'isHeaderCaption' | 'isFooterCaption' | 'hasCustomPos'>;
const inPicture = (c: Placed) => (!c.isHeaderCaption && !c.isFooterCaption) || Boolean(c.hasCustomPos);
/** A post or a chat, which is the meme itself. */
export const isSocialCard = (c: Pick<MemeCaption, 'isTweetCard' | 'isInstagramCard' | 'isWhatsAppCard'>) => Boolean(c.isTweetCard || c.isInstagramCard || c.isWhatsAppCard);
const startingText = (t: EditorTemplate | null | undefined) => {
  const own = t?.defaultCaptions || t?.captions;
  return own ? own.filter(inPicture).length : 2;
};

/** Whether the full editor is on a blank canvas with nothing on it yet: no photo, sticker or drawing, and no text on
    the picture beyond the template's own (a caption layout's bar captions don't count either way, until one is dragged
    out of its bar onto the picture). Not a multi-panel canvas, whose panels have cards of their own, nor one with a
    social card (tweet, Instagram post, WhatsApp chat). */
export function useBlankMeme(): boolean {
  const mode = useEditorUiStore((s) => s.mode);
  const blank = useMemeEditorStore((s) => Boolean(s.activeTemplate?.canvasOnly) && !s.activeTemplate?.isNativeLayout);
  const empty = useMemeEditorStore((s) =>
    !s.imageLayers?.length && !s.stickers?.length && !s.drawings?.length
    // Against the starting text there: the template's own, or (a template without any) the editor's TOP TEXT and
    // BOTTOM TEXT.
    && (s.captions || []).filter(inPicture).length <= startingText(s.activeTemplate)
    && !(s.captions || []).some(isSocialCard));
  return mode === 'full' && blank && empty;
}

/** Whether that canvas has no words of a layout's either: a meme picked from the templates then takes its place, rather
    than going on it as a photo. */
export function useEmptyCanvas(): boolean {
  const blank = useBlankMeme();
  const words = useMemeEditorStore((s) => s.captions.length > 0);
  return blank && !words;
}
