// The tools' pictures (ui/ToolStrip's `art`): each a small picture of what the tool does, drawn on the meme's own
// picture where it changes that, in place of a line icon. Styled by toolArt.css. Decorative: the button's label names
// it, so there is no text in them for screen readers (what is written in one is drawn by the stylesheet).
import type { CSSProperties, ReactNode } from 'react';
import type { TextLook } from './textLooks';
import './toolArt.css';

/** Shown where a tool has no picture to work on yet. */
const SAMPLE = './images/creator-drake.jpg';
const on = (picture: string | null) => ({ backgroundImage: `url("${picture || SAMPLE}")` }) as CSSProperties;
const Art = ({ className = '', style, children }: { className?: string; style?: CSSProperties; children?: ReactNode }) => (
  <span className={`ta ${className}`.trim()} style={style} aria-hidden="true">{children}</span>
);

// A stroke of the pen, as each brush paints it.
const STROKE = 'M11 31C17 13 25 13 27.5 25S37 38 47 17';
const Pad = ({ children }: { children: ReactNode }) => <svg className="ta-svg" viewBox="0 0 58 50" aria-hidden="true">{children}</svg>;

export function DrawArt({ tool, color }: { tool: string; color: string }) {
  if (tool === 'glow') {
    return (
      <Pad>
        <g className="ta-glow" style={{ '--c': color } as CSSProperties}>
          <path d={STROKE} stroke={color} strokeWidth="6.5" />
          <path d={STROKE} stroke="#ffffff" strokeWidth="2.6" />
        </g>
      </Pad>
    );
  }
  if (tool === 'highlighter') {
    return (
      <Pad>
        <path className="ta-line" d="M12 18H46M12 32H37" strokeWidth="4" />
        <path d="M9 32H42" stroke="#ffd60a" strokeWidth="13" strokeLinecap="butt" opacity="0.72" />
      </Pad>
    );
  }
  if (tool === 'eraser') {
    return (
      <Pad>
        <path d="M11 31C17 13 25 13 27.5 25" stroke={color} strokeWidth="5.5" />
        <path className="ta-line" d="M33 35.5C38 34 42 28 46.5 18" strokeWidth="2.4" strokeDasharray="0.5 5" />
        <g transform="rotate(28 31 32)">
          <rect x="24" y="25" width="15" height="13" rx="3" fill="#ffffff" stroke="none" />
          <path d="M24 33H39V35A3 3 0 0 1 36 38H27A3 3 0 0 1 24 35Z" fill="#ff7a9c" stroke="none" />
        </g>
      </Pad>
    );
  }
  if (tool === 'shape') {
    return (
      <Pad>
        <ellipse cx="22" cy="28" rx="11.5" ry="11" stroke={color} strokeWidth="3.8" />
        <path d="M47 12L34 23M34 14.5V23H42.5" stroke={color} strokeWidth="3.8" />
      </Pad>
    );
  }
  return <Pad><path d={STROKE} stroke={color} strokeWidth="5.5" /></Pad>;
}

// A face blocked out: what Censor does.
const MOSAIC = ['#6f4a35', '#d9a27c', '#c98d66', '#e0ab85', '#5d3d2c', '#e3b18c', '#2f2320', '#dca47e', '#2b201d', '#c58a63', '#d39c76', '#b8775a', '#c4694f', '#d8a07a', '#8a5a42'];
export const CensorArt = () => (
  <Art className="ta-mosaic">{MOSAIC.map((c, i) => <span key={i} style={{ background: c }} />)}</Art>
);

/** The picture, its right half under a filter. */
export const FiltersArt = ({ picture }: { picture: string | null }) => (
  <Art className="ta-pic" style={on(picture)}><span className="ta-pic ta-fried" style={on(picture)} /></Art>
);

/** The picture out of focus but for its middle. */
export const BackgroundArt = ({ picture }: { picture: string | null }) => (
  <Art className="ta-hold">
    <span className="ta-pic ta-blurred" style={on(picture)} />
    <span className="ta-pic ta-subject" style={on(picture)} />
  </Art>
);

/** The picture with a line written over it. */
export const CaptionArt = ({ picture }: { picture: string | null }) => (
  <Art className="ta-pic ta-captioned" style={on(picture)} />
);

export const FaceSwapArt = () => (
  <Art className="ta-faces">
    <img src="./faces/drake.jpg" alt="" draggable={false} />
    <img src="./faces/arjun.jpg" alt="" draggable={false} />
  </Art>
);

/** The meme on a white card, its caption over the picture. */
export const MemeStyleArt = ({ picture }: { picture: string | null }) => (
  <Art className="ta-card"><span className="ta-card-words" /><span className="ta-pic" style={on(picture)} /></Art>
);

export const CanvasColourArt = ({ colour }: { colour: string }) => (
  <Art className="ta-colour"><span style={{ background: colour }} /></Art>
);

export const BarsArt = ({ picture }: { picture: string | null }) => <Art className="ta-pic ta-bars" style={on(picture)} />;
export const WatermarkArt = ({ picture }: { picture: string | null }) => <Art className="ta-pic ta-mark" style={on(picture)} />;

/** Two of the pictures behind it (the templates'). */
export const TemplatesArt = ({ pictures }: { pictures: string[] }) => (
  <Art className="ta-stack">
    {(pictures.length > 1 ? pictures.slice(0, 2) : [SAMPLE, SAMPLE]).map((src, i) => <span key={i} className="ta-pic" style={on(src)} />)}
  </Art>
);

export const EmojiArt = () => <Art className="ta-emoji" />;
export const StickerArt = ({ src }: { src: string }) => <Art className="ta-sticker"><img src={src} alt="" draggable={false} /></Art>;
export const AddTextArt = () => <Art className="ta-add" />;

export const BubbleArt = () => (
  <Pad>
    <path d="M16 11H42A8 8 0 0 1 50 19V25C50 30 51 33 54 34.5C50.500 35.300 47.500 34.800 45.500 32.900A8 8 0 0 1 42 33H16A8 8 0 0 1 8 25V19A8 8 0 0 1 16 11Z" fill="#0a84ff" stroke="none" transform="translate(-1.500 3)" />
    <path d="M19.500 25H19.510M27.500 25H27.510M35.500 25H35.510" stroke="#ffffff" strokeWidth="4.600" />
  </Pad>
);

export const SocialArt = () => (
  <Pad>
    <rect x="9" y="8" width="40" height="34" rx="7" fill="#ffffff" stroke="none" />
    <circle cx="18" cy="17" r="4.500" fill="#e1306c" stroke="none" />
    <path d="M26 15H38M26 20H33" stroke="#c9ccd4" strokeWidth="2.600" />
    <path d="M14 27.500H43M14 32.500H36" stroke="#17191f" strokeWidth="2.600" />
    <path d="M41 38.200C38.600 36.200 38 35 38 34A1.700 1.700 0 0 1 41 33.200A1.700 1.700 0 0 1 44 34C44 35 43.400 36.200 41 38.200Z" fill="#f91880" stroke="none" />
  </Pad>
);

/** Text in a ready-made look, on the picture. */
export const LookArt = ({ look, picture }: { look: TextLook; picture: string | null }) => (
  <Art className="ta-pic ta-looked" style={on(picture)}><span className={`ta-look ta-look--${look.id}`} /></Art>
);
