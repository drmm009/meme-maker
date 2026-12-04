// The object on each maker card on Home (HomeTools.tsx), made of the app's own meme templates
// (public/images, the same pictures Home's shelves load, so nothing extra to fetch):
// - Meme video: a clip on screen with its caption, over the editor's timeline of clips, trim and playhead.
// - Face swap: a template before and after, another face swapped in, a curved arrow between.
// - AI meme: an idea typed in a chat bubble, and the caption it gives landing on a template.
// - GIF maker: a dance clip's frames fanned behind the GIF they make, which loops through them.
// - Stickers: a sticker sheet, a template's head peeled off it as a die-cut sticker, its slot left empty.
// Each stands at rest in its finished pose; its card adds .is-play to play its one gesture
// (homeTools.css). Decorative only: the card's stage hides it from screen readers.
import { useId } from 'react';
import { Clapperboard, Mic, Repeat, ScanFace, Scissors, Sparkles } from 'lucide-react';

/**
 * Meme video: a clip on screen with its caption on top and its length in the corner, and under it the
 * editor's timeline: three clips, the trimmed part framed in the maker's colour, and the playhead.
 */
const VIDEO_CLIP = './images/Magnus-Carlsen-table-slam-1024x419.webp';
const TIMELINE = [
  { src: './images/drake-pointing.jpg', focus: '60% 30%' },
  { src: VIDEO_CLIP, focus: '85% 50%' },
  { src: './images/aura-farming-kid.webp', focus: '50% 35%' },
];

export function VideoEdit() {
  return (
    <span className="mo mo-vid" aria-hidden="true">
      <span className="mo-vid-screen">
        <img src={VIDEO_CLIP} alt="" loading="lazy" decoding="async" draggable={false} />
        <span className="mo-vid-cap">WHEN WIFI DROPS MID-GAME</span>
        <span className="mo-vid-time">0:07</span>
      </span>
      <span className="mo-vid-track">
        {TIMELINE.map(({ src, focus }) => (
          <span key={src} className="mo-vid-clip">
            <img src={src} alt="" loading="lazy" decoding="async" draggable={false} style={{ objectPosition: focus }} />
          </span>
        ))}
        <span className="mo-vid-trim" />
        <span className="mo-vid-head" />
      </span>
      <Burst />
      <Sparkle className="mo-spark" />
      <span className="mo-badge">
        <Clapperboard size={14} strokeWidth={2.4} />
      </span>
    </span>
  );
}

/** The curved arrow from a before to its after, drawn white on a dark edge. */
function CurvedArrow() {
  return (
    <svg className="mo-arrow" viewBox="0 0 40 28" aria-hidden="true">
      <path className="mo-arrow-edge" d="M5 23 Q8 8 30 9" />
      <path className="mo-arrow-line" d="M5 23 Q8 8 30 9" />
      <path className="mo-arrow-edge" d="M24 3 L32 9 L25 15" />
      <path className="mo-arrow-tip" d="M24 3 L32 9 L25 15" />
    </svg>
  );
}

/** A four-point sparkle. */
function Sparkle({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 20 20" aria-hidden="true">
      <path d="M10 0 C11 7 13 9 20 10 C13 11 11 13 10 20 C9 13 7 11 0 10 C7 9 9 7 10 0 Z" className="mo-fill" />
    </svg>
  );
}

/** Three little lines, a burst of excitement at an after's corner. */
function Burst() {
  return (
    <svg className="mo-burst" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M5 2 L7 9 M14 4 L11 10 M18 11 L12 13" className="mo-burst-line" />
    </svg>
  );
}

const SWAP_PHOTO = './images/drake-smile.jpg';
/** The same template with another face swapped in (the owner's own edit). */
const SWAPPED_PHOTO = './images/faceswap-drake-after.webp';

/** Face swap: the template before, a curved arrow, and the same template with a face swapped in. */
export function FaceSwapPair() {
  return (
    <span className="mo mo-fs" aria-hidden="true">
      <span className="mo-fs-photo mo-fs-before">
        <img src={SWAP_PHOTO} alt="" loading="lazy" decoding="async" draggable={false} />
      </span>
      <span className="mo-fs-photo mo-fs-after">
        <img src={SWAP_PHOTO} alt="" loading="lazy" decoding="async" draggable={false} />
        <img className="mo-fs-swapped" src={SWAPPED_PHOTO} alt="" loading="lazy" decoding="async" draggable={false} />
      </span>
      <CurvedArrow />
      <Burst />
      <Sparkle className="mo-spark" />
      <span className="mo-badge">
        <ScanFace size={14} strokeWidth={2.4} />
      </span>
    </span>
  );
}

export function CaptionBubble() {
  return (
    <span className="mo mo-ai" aria-hidden="true">
      <span className="mo-ai-meme">
        <img src="./images/James-Doakes-Staring-1024x890.webp" alt="" loading="lazy" decoding="async" draggable={false} />
        <span className="mo-ai-cap">ME AT 9:01 AM ON A MONDAY</span>
      </span>
      <span className="mo-ai-bubble">
        <span className="mo-ai-dots">
          <i />
          <i />
          <i />
        </span>
        <span className="mo-ai-text">
          <Sparkles size={11} strokeWidth={2.6} />
          monday mood
        </span>
      </span>
    </span>
  );
}

/** GIF maker: a dance clip's frames fanned out behind the GIF they make, which plays them in a loop. */
const DANCE = './images/Akshay-Kumar-Dance-at-Baraat-1024x428.webp';

export function GifLoop() {
  return (
    <span className="mo mo-gif" aria-hidden="true">
      <span className="mo-gif-back mo-gif-back--2">
        <img src={DANCE} alt="" loading="lazy" decoding="async" draggable={false} />
      </span>
      <span className="mo-gif-back mo-gif-back--1">
        <img src={DANCE} alt="" loading="lazy" decoding="async" draggable={false} />
      </span>
      <span className="mo-gif-front">
        <img className="mo-gif-frame" src={DANCE} alt="" loading="lazy" decoding="async" draggable={false} />
        <span className="mo-gif-tag">GIF</span>
        <span className="mo-gif-bar">
          <i />
        </span>
      </span>
      <Burst />
      <Sparkle className="mo-spark" />
      <span className="mo-badge">
        <Repeat size={14} strokeWidth={2.4} />
      </span>
    </span>
  );
}

/**
 * Stickers: a sticker sheet with Arjun Kapoor's head peeled off it as a die-cut sticker (white edge and
 * all), its empty slot left on the sheet beside a word sticker and a round one. The cut is traced
 * loosely round his head in the picture's own pixels (1024 × 1018), as a die-cut printer leaves a
 * margin; the slot is the same cut, so the head fits it.
 */
const HEAD = './images/arjun-kapoor-angry-1024x1018.webp';
const HEAD_CUT =
  'M470 96 L540 90 L590 102 L630 118 L672 150 L700 190 L702 230 L690 262 L678 300 L688 340 L672 380 L656 420 L630 465 L600 500 L560 524 L500 526 L462 500 L440 460 L426 420 L418 370 L412 320 L398 270 L386 220 L388 170 L410 128 Z';
/** The cut with room round it for its white edge. */
const HEAD_BOX = '370 74 348 468';

export function StickerSheet() {
  const clip = `mo-stk-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <span className="mo mo-stk" aria-hidden="true">
      <span className="mo-stk-sheet">
        <svg className="mo-stk-slot" viewBox={HEAD_BOX}>
          <path d={HEAD_CUT} className="mo-stk-slot-line" />
          <path d={HEAD_CUT} className="mo-stk-slot-fill" />
        </svg>
        <span className="mo-stk-word">NO COMMENT</span>
        <span className="mo-stk-dot">
          <Mic size={11} strokeWidth={2.8} />
        </span>
      </span>
      <svg className="mo-stk-head" viewBox={HEAD_BOX}>
        <defs>
          <clipPath id={clip}>
            <path d={HEAD_CUT} />
          </clipPath>
        </defs>
        <path d={HEAD_CUT} className="mo-stk-edge" />
        <image href={HEAD} width="1024" height="1018" clipPath={`url(#${clip})`} />
      </svg>
      <Burst />
      <Sparkle className="mo-spark" />
      <span className="mo-badge">
        <Scissors size={14} strokeWidth={2.4} />
      </span>
    </span>
  );
}
