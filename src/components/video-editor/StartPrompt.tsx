import type { SyntheticEvent } from 'react';
import { SquarePlay, Image as ImageIcon, Clapperboard, Link2 } from 'lucide-react';
import CanvasStartPrompt from '../ui/CanvasStartPrompt';
import MakerStart from '../makers/MakerStart';
import { DEFAULT_BACKGROUND, useEditorStore } from '../../store/useVideoEditorStore';
import { inkFor } from '../../utils/inkFor';

type StartKind = 'video' | 'photo' | 'clips' | 'link';

// Keeps taps on the card's buttons from reaching the canvas under it (selecting, dragging).
const stop = (e: SyntheticEvent) => e.stopPropagation();

const WAYS = [
  { kind: 'link', label: 'Link', name: 'Link', Icon: Link2 },
  { kind: 'photo', label: 'Photo', name: 'Photo', Icon: ImageIcon },
  { kind: 'clips', label: 'Clip', name: 'Meme clip', Icon: Clapperboard },
] as const;

// The empty video's first step, inside the canvas (CanvasPreview's children): add a video, or start from a video link,
// a photo or a meme clip. The canvas is a start card with the cat of Home's Meme video card (MakerStart, in the
// canvas's own shape; grey, with the orange on its one big button: video-editor.css) until
// something is on it; once its background has been changed the card would hide that, so then it is the plain prompt.
export default function StartPrompt({ onPick }: { onPick: (kind: StartKind) => void }) {
  const background = useEditorStore((s) => s.backgroundColor);
  if (background && background.toLowerCase() !== DEFAULT_BACKGROUND) {
    return (
      <CanvasStartPrompt
        title="Start your video"
        ink={inkFor(background)}
        primary={{ id: 'video', label: 'Add a video', Icon: SquarePlay, onPick: () => onPick('video') }}
        hint="Then layer text, stickers and sounds on it."
        secondary={WAYS.map((w) => ({ id: w.kind, label: w.name, Icon: w.Icon, onPick: () => onPick(w.kind) }))}
      />
    );
  }
  return (
    <div className="vt-start" onPointerDown={stop} onMouseDown={stop} onTouchStart={stop}>
      <MakerStart maker="video" className="maker-start--canvas" label="Start your video" title="Turn a clip into a meme" go={{ label: 'Add a video', Icon: SquarePlay, onPick: () => onPick('video') }}>
        {WAYS.map((w) => (
          <button key={w.kind} type="button" className="maker-more-btn" aria-label={w.name} title={w.name} onClick={() => onPick(w.kind)}>
            <w.Icon size={18} strokeWidth={2.3} aria-hidden="true" />
            <span>{w.label}</span>
          </button>
        ))}
      </MakerStart>
    </div>
  );
}
