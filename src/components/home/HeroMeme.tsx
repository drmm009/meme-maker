// The hero banner's picture (HeroBento.tsx, heroMemes.ts): a meme being made. It lies on a slant and runs
// off the block's edges, with the editor's own text box on it (canvas/render/handles.ts: an orange frame,
// a white dot on its corner, bars on its sides), where the caption types itself. On each turn
// (useHeroTurn.ts) the next picture pushes the last one out and gets its caption. With less motion or on a
// low-end phone it is the first meme, finished and still. Decorative: hidden from screen readers.
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { HERO_MEMES } from './heroMemes';
import { motionAllowed } from './motion';

/** Before the first letter: the box comes up on the picture first, and on a turn the picture slides in. */
export const FIRST_LETTER_MS = 650;
const FIRST_LETTER_ON_TURN_MS = 950;
/** After a letter, and after a space: a short breath between words, as fingers do. */
const LETTER_MS = 32;
const SPACE_MS = 64;

/** The words typing themselves, `after` that long; with null they are all there from the start. The ones
    still to come hold their place, so no line jumps. */
function Caption({ text, after }: { text: string; after: number | null }) {
  const [typed, setTyped] = useState(after === null ? text.length : 0);
  const done = typed >= text.length;

  useEffect(() => {
    if (after === null || done) return undefined;
    const pause = text[typed - 1] === ' ' ? SPACE_MS : LETTER_MS;
    const timer = window.setTimeout(() => setTyped(typed + 1), typed === 0 ? after : pause);
    return () => window.clearTimeout(timer);
  }, [text, after, typed, done]);

  // The caret is part of the typed words' own box, drawn at its end (heroBento.css).
  return (
    <p className="hm-caption">
      <span className={after === null ? undefined : `hm-typed${done ? ' is-done' : ''}`}>{text.slice(0, typed)}</span>
      <span className="hm-to-come">{text.slice(typed)}</span>
    </p>
  );
}

export default function HeroMeme({ turn }: { turn: number }) {
  const [moving] = useState(motionAllowed);
  const now = turn % HERO_MEMES.length;
  const was = turn > 0 ? (turn - 1) % HERO_MEMES.length : -1;

  return (
    <div className={`hm${moving ? ' is-moving' : ''}${turn > 0 ? ' is-turning' : ''}`} aria-hidden="true">
      {HERO_MEMES.map(({ src, caption, focus, box, tall }, i) => {
        // The turn this one came on: it keeps its typed words as the next pushes it out.
        const came = i === now ? turn : turn - 1;
        const firstLetter = came === 0 ? FIRST_LETTER_MS : FIRST_LETTER_ON_TURN_MS;
        return (
          <div key={src} className={`hm-shot${i === now ? ' is-on' : ''}${i === was ? ' is-off' : ''}`}>
            <img
              src={src}
              alt=""
              style={{ objectPosition: focus }}
              fetchPriority={i === 0 ? 'high' : 'low'}
              // The first one: never an empty box painted while it decodes.
              decoding={i === 0 ? 'sync' : 'async'}
              draggable={false}
            />
            {(i === now || i === was) && (
              <div className="hm-safe" key={came}>
                <div
                  className={`hm-box hm-box--${tall.at}`}
                  style={
                    {
                      '--left': box.left,
                      '--top': box.top,
                      '--width': box.width,
                      '--letters': box.letters,
                      '--tall-letters': tall.letters,
                    } as CSSProperties
                  }
                >
                  <span className="hm-bar" />
                  <span className="hm-bar hm-bar--right" />
                  <Caption text={caption} after={moving ? firstLetter : null} />
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
