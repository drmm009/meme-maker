// What is stuck on each maker's card, on Home (home/HomeTools.tsx) and at the start of its own page (MakerStart.tsx):
// one of MemeLime's characters as a big die-cut sticker (public/images/makers, cut from the owner's own art), with
// a black chip of what the maker does:
// - Meme video: the cat in headphones, over a clip's sound playing.
// - AI meme: the cat who can't believe it, and the idea it was given.
// - Stickers: the goose, with the line it is being cut out along, and the scissors.
// - GIF maker: Doge, who rocks from side to side in three frames, as a GIF does.
// - Face swap: a cat's head on a Shiba's folded arms.
// - Image editor (no card on Home; the start of a blank canvas, editor/ImageStartPrompt.tsx): the Shiba at its laptop,
//   and a caption.
// At rest each is in its finished pose; makerArt.css moves them. Decorative: what holds them hides them from
// screen readers.
import type { ComponentType } from 'react';
import { ArrowRightLeft, Play, Repeat, Scissors, Sparkles, Type } from 'lucide-react';
import './makerColours.css';
import './makerArt.css';

/** The editors by what they make; also their `data-maker`, which gives them their colours. */
export type MakerId = 'image' | 'video' | 'ai' | 'stickers' | 'gif' | 'faceswap';

const Pic = ({ name, className = '' }: { name: string; className?: string }) => (
  <img className={`mkr-pic ${className}`.trim()} src={`./images/makers/${name}.webp`} alt="" loading="lazy" decoding="async" draggable={false} />
);

/** A clip's sound, as bars; drawn twice, the part already played in the maker's colour. */
const WAVE = 'M1.5 5.5v5M5.5 3.5v9M9.5 1v14M13.5 4.5v7M17.5 2.5v11M21.5 5v6M25.5 3v10M29.5 1.5v13M33.5 5v6M37.5 2.5v11M41.5 5.5v5M45.5 3.5v9M49.5 1.5v13M53.5 5v6';

function ImageArt() {
  return (
    <>
      <Pic name="image" />
      <span className="mkr-chip mkr-chip--caption">
        <Type size={13} strokeWidth={3} />
        <span className="mkr-chip-words">such meme</span>
      </span>
    </>
  );
}

function VideoArt() {
  return (
    <>
      <Pic name="video" />
      <span className="mkr-chip mkr-chip--sound">
        <Play size={12} fill="currentColor" strokeWidth={2.6} />
        <svg className="mkr-wave" viewBox="0 0 55 16" width="55" height="16">
          <path d={WAVE} />
          <path className="mkr-wave-on" d={WAVE} />
        </svg>
        <span className="mkr-chip-words">0:07</span>
      </span>
    </>
  );
}

function AiArt() {
  return (
    <>
      <Pic name="ai" />
      <span className="mkr-chip mkr-chip--idea">
        <Sparkles size={13} strokeWidth={2.6} />
        <span className="mkr-chip-words">the vet bill</span>
      </span>
    </>
  );
}

/** Just outside the goose's white edge, in the picture's own pixels (640 x 420). */
const CUT_LINE =
  'M172 -10C186 -12 200 -12 214 -10C229 -9 243 -3 257 2C271 7 286 11 301 17C315 23 333 26 340 36C348 46 343 65 344 80C345 94 338 113 346 122C354 133 379 130 389 139C398 150 407 170 404 182C401 194 383 205 370 213C357 223 328 227 326 236C324 246 346 265 358 269C371 274 388 271 401 264C415 257 430 240 441 227C452 213 460 198 471 184C483 170 496 155 509 141C522 129 538 115 552 107C566 100 583 92 595 95C608 99 621 115 624 127C627 139 611 155 613 170C614 184 631 199 635 213C641 228 647 242 644 256C641 270 628 285 617 300C607 314 590 326 580 340C571 355 572 371 562 383C553 396 539 411 525 417C512 423 497 418 483 418C468 418 453 418 439 418C425 418 411 418 396 418C382 418 368 418 354 418C339 418 324 418 310 418C296 418 282 418 267 418C253 418 238 418 224 418C210 418 195 418 181 418C167 418 151 423 137 418C124 414 111 404 101 393C90 381 81 364 73 350C66 336 62 320 58 306C54 292 54 278 51 264C49 249 47 234 44 220C40 206 37 192 29 180C22 168 -2 157 -4 144C-6 132 6 114 16 103C27 93 47 92 59 81C70 69 74 50 85 37C97 25 114 11 128 4C142 -4 157 -8 172 -10Z';

function StickerArt() {
  return (
    <>
      <svg className="mkr-cut" viewBox="0 0 640 420">
        <path d={CUT_LINE} />
      </svg>
      <Pic name="stickers" />
      <span className="mkr-chip mkr-chip--round mkr-chip--snip">
        <Scissors strokeWidth={2.4} />
      </span>
    </>
  );
}

function GifArt() {
  return (
    <>
      <svg className="mkr-shake" viewBox="0 0 100 108">
        <path d="M9 33Q3 45 6 58M-3 38Q-8 48 -5 57M91 33Q97 45 94 58M103 38Q108 48 105 57" />
      </svg>
      <Pic name="gif" className="mkr-rock" />
      <span className="mkr-chip mkr-chip--gif">
        <Repeat size={13} strokeWidth={3} />
        <span className="mkr-chip-words">GIF</span>
      </span>
    </>
  );
}

function FaceSwapArt() {
  return (
    <>
      <Pic name="swap-body" className="mkr-body" />
      <Pic name="swap-head" className="mkr-head" />
      <span className="mkr-chip mkr-chip--round mkr-chip--swap">
        <ArrowRightLeft strokeWidth={2.6} />
      </span>
    </>
  );
}

const ART: Record<MakerId, ComponentType> = { image: ImageArt, video: VideoArt, ai: AiArt, stickers: StickerArt, gif: GifArt, faceswap: FaceSwapArt };

/** A maker's character, filling what holds it (which has the sticker's --shape). */
export default function MakerArt({ maker }: { maker: MakerId }) {
  const Art = ART[maker];
  return (
    <span className="mkr-press">
      <Art />
    </span>
  );
}
