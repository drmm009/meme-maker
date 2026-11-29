import { useState } from 'react';
import type { CSSProperties } from 'react';
import { LayoutTemplate } from 'lucide-react';
import { Sheet, Section, SwatchRow } from '../../ui';
import { useMemeEditorStore } from '../store/useMemeEditorStore';
import { FRAME_COLORS, MEME_STYLES, STYLE_PLACEHOLDER, styleCaptionIndex, styleDef } from '../memeStyles';
import type { MemeStyleDef, MemeStyleId, MemeStyleState } from '../memeStyles';
import { isColorDark } from '../../../utils/captionLayout';
import type { EditorActions } from './selection';
import './memeStyleSheet.css';

type Caption = { id: string; text?: string } & Record<string, unknown>;
interface StyleStore {
  captions: Caption[];
  memeStyle: MemeStyleState | null;
  activeTemplate: { canvasOnly?: boolean; rawImageUrl?: string; imageUrl?: string } | null;
  imageLayers: { url?: string }[];
}

// A style's card: the meme drawn small in that style, with the picture and the caption it has now.
export function StylePreview({ def, picture, words, color }: { def: MemeStyleDef; picture: string | null; words: string; color: string }) {
  const tint = def.framed ? color : def.color;
  const ink = isColorDark(tint) ? '#ffffff' : '#111111';
  const photo = <span className="ms-photo" style={picture ? { backgroundImage: `url("${picture}")` } : undefined} />;
  const frame = { '--ms-frame': tint, '--ms-ink': ink } as CSSProperties;
  return (
    <span className={`ms-art ms-art--${def.id}`} style={frame} aria-hidden="true">
      {def.id === 'caption' && <span className="ms-words ms-words--plain ms-words--left">{words}</span>}
      {def.id === 'bars' && <span className="ms-bar"><span className="ms-words ms-words--impact">{words}</span></span>}
      {photo}
      {def.id === 'bars' && <span className="ms-bar" />}
      {def.id === 'polaroid' && <span className="ms-words ms-words--plain">{words}</span>}
      {def.id === 'classic' && <span className="ms-over ms-over--top ms-words ms-words--impact ms-words--outline">{words}</span>}
      {def.id === 'subtitle' && <span className="ms-over ms-over--foot ms-words ms-words--sub">{words}</span>}
      {def.id === 'news' && (
        <>
          <span className="ms-live">LIVE</span>
          <span className="ms-news">
            <span className="ms-news-tag">BREAKING NEWS</span>
            <span className="ms-news-head">{words}</span>
          </span>
        </>
      )}
      {def.id === 'poster' && <span className="ms-words ms-words--serif">{words}</span>}
    </span>
  );
}

// The Canvas tab's Meme style sheet: the meme laid out in a ready-made style (editor/memeStyles):
// Caption, Polaroid, Classic, Black bars and Breaking news in a row, See all adding Subtitle and
// Poster as a grid; then the Frame colours for a style with a frame (Caption, Polaroid) or bars.
// Each card shows the meme's own picture and caption, in the style's own colour (the picked one in
// the colour chosen). A pick applies at once (one undo step); Done closes the sheet.
export default function MemeStyleSheet({ actions, onClose }: { actions: EditorActions; onClose: () => void }) {
  const captions = useMemeEditorStore((s: StyleStore) => s.captions);
  const memeStyle = useMemeEditorStore((s: StyleStore) => s.memeStyle);
  const template = useMemeEditorStore((s: StyleStore) => s.activeTemplate);
  const imageLayers = useMemeEditorStore((s: StyleStore) => s.imageLayers);
  const [all, setAll] = useState(false);

  const at = styleCaptionIndex(captions);
  const words = (at >= 0 && String(captions[at].text || '').trim()) || STYLE_PLACEHOLDER;
  const picture = (!template?.canvasOnly && (template?.rawImageUrl || template?.imageUrl)) || imageLayers?.find((l: { url?: string }) => l.url)?.url || null;
  const current = styleDef(memeStyle?.id);
  const color = memeStyle && current?.framed ? memeStyle.color : FRAME_COLORS[0];
  const shown = all ? MEME_STYLES : MEME_STYLES.filter((s) => s.main);

  // A style starts in its own colour (as its card shows it); the Frame colours then change it.
  const pick = (id: MemeStyleId) => actions.handleApplyMemeStyle?.(id, styleDef(id)?.color || '#ffffff');

  return (
    <Sheet
      Icon={LayoutTemplate}
      className="ie-tool-sheet ms-sheet"
      title="Meme style"
      onClose={onClose}
      aside={(
        <button type="button" className="ms-see-all" aria-expanded={all} onClick={() => setAll((v) => !v)}>
          {all ? 'Fewer' : 'See all'}
        </button>
      )}
      action={{ label: 'Done', variant: 'primary', Icon: null, onClick: onClose }}
    >
      <div className={`ms-styles${all ? ' ms-styles--all' : ''}`} role="radiogroup" aria-label="Meme styles">
        {shown.map((def) => {
          const on = memeStyle?.id === def.id;
          return (
            <button key={def.id} type="button" role="radio" aria-checked={on} className={`ms-card${on ? ' is-on' : ''}`} onClick={() => pick(def.id)}>
              <StylePreview def={def} picture={picture} words={words} color={on && memeStyle ? memeStyle.color : def.color} />
              <span className="ms-name">{def.name}</span>
            </button>
          );
        })}
      </div>
      {current?.framed && (
        <Section title={current.id === 'bars' ? 'Bar colour' : 'Frame colour'}>
          <SwatchRow
            colors={FRAME_COLORS}
            value={color}
            ariaLabel="Frame colour"
            onChange={(c: string) => actions.handleApplyMemeStyle?.(current.id, c)}
          />
        </Section>
      )}
    </Sheet>
  );
}
