import type { ChangeEvent, SyntheticEvent } from 'react';
import { ImagePlus, LayoutTemplate, Sticker, Type } from 'lucide-react';
import CanvasStartPrompt from '../ui/CanvasStartPrompt';
import MakerStart from '../makers/MakerStart';
import { useMemeEditorStore } from './store/useMemeEditorStore';
import type { MemeCaption } from '../../model/memeDocument';
import { useEditorUiStore } from './store/useEditorUiStore';
import { useBlankMeme } from './tools/blankMeme';
import { primeKeyboard } from './panels/textWriterKeyboard';
import { TEXT_WRAP } from './hooks/newLayerPosition';
import { inkFor } from '../../utils/inkFor';
import { useWideScreen } from '../ui/useWideScreen';

// The canvas's colour until one is picked.
const DEFAULT_BACKGROUND = '#ffffff';
// Keeps taps on the card from reaching the canvas under it (selecting, dragging).
const stop = (e: SyntheticEvent) => e.stopPropagation();

// A blank canvas's first step, on the canvas's image area (CanvasStage's .ie-image-area, so a caption layout's header
// and footer bars stay clear): add a photo, or start with text (a caption in the middle of the picture, open for
// typing), a template or stickers. It shows while nothing is on it (tools/blankMeme.ts) and no sheet is open. The canvas
// is a start card (MakerStart, in the canvas's own shape) with the Shiba at its laptop; once the canvas has a colour of
// its own the card would hide that, so then it is the plain prompt.
export default function ImageStartPrompt({ onPhoto }: { onPhoto: (e: ChangeEvent<HTMLInputElement>) => void }) {
  const blank = useBlankMeme();
  const bg = useMemeEditorStore((s) => s.canvasBgColor);
  const gradient = useMemeEditorStore((s) => s.canvasBgGradient);
  const activeTemplate = useMemeEditorStore((s) => s.activeTemplate);
  const sheet = useEditorUiStore((s) => s.sheet);
  const openSheet = useEditorUiStore((s) => s.openSheet);
  const openWriter = useEditorUiStore((s) => s.openWriter);
  const captions = useMemeEditorStore((s) => s.captions);
  const stickers = useMemeEditorStore((s) => s.stickers);
  const imageLayers = useMemeEditorStore((s) => s.imageLayers);
  const setCaptions = useMemeEditorStore((s) => s.setCaptions);
  const setActiveLayerId = useMemeEditorStore((s) => s.setActiveLayerId);
  const pushHistory = useMemeEditorStore((s) => s.pushHistory);
  const deskTool = useEditorUiStore((s) => s.deskTool);
  // The library already open beside the canvas on a computer (DeskTools) needs no button here.
  const openBeside = useWideScreen() ? deskTool : null;

  if (!blank || sheet) return null;

  // A caption in the middle of the picture, open in the writing mode.
  const addText = () => {
    primeKeyboard();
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
      width: TEXT_WRAP,
      zIndex: maxZ + 1,
    };
    setCaptions([...(captions || []), cap]);
    setActiveLayerId(cap.id);
    pushHistory();
    openWriter(cap.id);
  };
  const ways = [
    { id: 'text', label: 'Text', Icon: Type, onPick: addText },
    { id: 'templates', label: 'Templates', Icon: LayoutTemplate, onPick: () => openSheet('templates') },
    { id: 'stickers', label: 'Stickers', Icon: Sticker, onPick: () => openSheet('stickers') },
  ].filter((w) => w.id === 'text' || w.id !== openBeside);

  // Keep the canvas transparent for pre-built meme formats whose captions sit on the picture itself
  // (Classic, Subtitle, News flash) so users see the layout right away.
  const isOverlayFormat = /^custom-(classic|subtitle|news)-/.test(activeTemplate?.id || '')
    || Boolean(captions?.some((c) => c.isBreakingNews || c.isDemotivationalTitle || c.isDemotivationalSubtitle));
  if (gradient || (bg && bg.toLowerCase() !== DEFAULT_BACKGROUND) || isOverlayFormat) {
    return (
      <CanvasStartPrompt
        title="Start your meme"
        ink={inkFor(gradient ? undefined : bg)}
        primary={{ id: 'photo', label: 'Add a photo', Icon: ImagePlus, accept: 'image/*,video/*', onFile: onPhoto }}
        hint={captions?.length ? 'Then tap the captions to write your joke.' : 'Then add your text on top.'}
        secondary={ways}
      />
    );
  }
  return (
    <div className="ie-start" onPointerDown={stop} onMouseDown={stop} onTouchStart={stop}>
      <MakerStart
        maker="image"
        className="maker-start--canvas"
        label="Start your meme"
        title="Turn a photo into a meme"
        go={{ label: 'Add a photo', Icon: ImagePlus, accept: 'image/*,video/*', onFile: (file) => onPhoto({ target: { files: [file], value: '' } } as unknown as ChangeEvent<HTMLInputElement>) }}
      >
        {ways.map((w) => (
          <button key={w.id} type="button" className="maker-more-btn" aria-label={w.label} title={w.label} onClick={w.onPick}>
            <w.Icon size={18} strokeWidth={2.3} aria-hidden="true" />
            <span>{w.label}</span>
          </button>
        ))}
      </MakerStart>
    </div>
  );
}
