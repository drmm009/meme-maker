// Home's makers, below the Trending shelf: a heading as the shelves' (pages/TemplateShelf.tsx: "Make
// your own" beside its icon on a grey disc), then Meme video, Face swap, AI meme, GIF maker and
// Stickers as a bento of colour cards (social cards have their own shelf on Home, not a card). Each
// card is its maker's colour, one of MemeLime's cartoon characters as a sticker with a white edge
// (public/images/makers: the shades cat, the Shiba, the penguin, the panda and the headphones cat)
// standing in its corner and popping a little out of its top, a few hand-drawn marks
// (makerDoodles.tsx), its name, a line saying what it does and an arrow. Meme video is the wide card
// on top, its name in two colours; the layout is in homeTools.css.
import { useId } from 'react';
import type { ComponentType } from 'react';
import { ArrowRight, Sparkles as SparklesIcon } from 'lucide-react';
import { Blob, FaceScan, GifBadge, MotionMarks, ScissorsCut, SparkLines, Sparkles } from './makerDoodles';
import '../pages/iosLook.css';
import '../pages/templateShelf.css';
import './homeTools.css';

export type ToolAction = 'video' | 'stickers' | 'faceswap' | 'ai' | 'gif';

interface ToolItem {
  action: ToolAction;
  label: string;
  // The name as shown: a second word on its own line in the card's colour (the big card).
  title: [string, string?];
  about: string;
  // The maker's mark beside its name (a drawn icon), if it has one.
  Mark?: ComponentType<{ className?: string }>;
  // One of MemeLime's cartoon characters, a sticker with a white edge (public/images/makers).
  art: string;
}

// In the order they're laid out (and read).
const TOOLS: ToolItem[] = [
  { action: 'video', label: 'Meme video', title: ['Meme', 'Video'], about: 'Trim clips, add captions and sound', art: './images/makers/cast-video.webp' },
  { action: 'faceswap', label: 'Face swap', title: ['Face Swap'], about: 'Put your face in any meme', Mark: FaceScan, art: './images/makers/cast-faceswap.webp' },
  { action: 'ai', label: 'AI meme', title: ['AI Meme'], about: 'Type an idea, get the captions', Mark: Sparkles, art: './images/makers/cast-ai.webp' },
  { action: 'gif', label: 'GIF maker', title: ['GIF Maker'], about: 'Turn a clip into a GIF', Mark: GifBadge, art: './images/makers/cast-gif.webp' },
  { action: 'stickers', label: 'Stickers', title: ['Stickers'], about: 'Cut out a photo in one tap', Mark: ScissorsCut, art: './images/makers/cast-stickers.webp' },
];

// The drawn marks round each card's cut-out.
function CardMarks({ action }: { action: ToolAction }) {
  switch (action) {
    case 'video':
      return (
        <>
          <Blob className="hh-mark hh-mark--blob" />
          <SparkLines className="hh-mark hh-mark--spark" />
          <SparkLines className="hh-mark hh-mark--burst" />
        </>
      );
    case 'faceswap':
      return <MotionMarks className="hh-mark hh-mark--motion" flip />;
    case 'ai':
      return <SparkLines className="hh-mark hh-mark--spark" />;
    case 'gif':
      return <MotionMarks className="hh-mark hh-mark--motion" />;
    default:
      return <Blob className="hh-mark hh-mark--blob" />;
  }
}

export default function HomeTools({ onAction }: { onAction: (action: ToolAction) => void }) {
  const id = useId();
  return (
    <section className="ios ex-section hh-makers" aria-labelledby={`${id}-title`}>
      <div className="ex-section-head">
        <div className="ex-head-left">
          <span className="ex-head-icon" aria-hidden="true">
            <SparklesIcon size={18} />
          </span>
          <div className="ex-head-words">
            <h2 id={`${id}-title`} className="ios-section-title">
              Make your own
            </h2>
            <span className="ex-head-sub">Videos, stickers, GIFs and more</span>
          </div>
        </div>
      </div>

      <nav className="hh-tools" aria-label="Makers">
        {TOOLS.map(({ action, label, title, about, Mark, art }) => (
          <button
            key={action}
            type="button"
            className={`hh-tool hh-tool--${action}`}
            onClick={() => onAction(action)}
            aria-label={label}
            aria-describedby={`${id}-${action}`}
          >
            <span className="hh-tool-bg" aria-hidden="true">
              <CardMarks action={action} />
            </span>
            <span className="hh-tool-art" aria-hidden="true">
              <img src={art} alt="" draggable={false} decoding="async" />
            </span>
            <span className="hh-tool-text">
              {Mark && <Mark className="hh-tool-mark" />}
              <span className="hh-tool-label">
                {title[0]}
                {title[1] && <em>{title[1]}</em>}
              </span>
              <span className="hh-tool-about" id={`${id}-${action}`}>{about}</span>
              <span className="hh-tool-go" aria-hidden="true">
                <ArrowRight strokeWidth={2.6} />
              </span>
            </span>
          </button>
        ))}
      </nav>
    </section>
  );
}
