// The Stickers maker's outline styles, on its page (StickerStudio) before Generate: Style and the picked one's name,
// then a tile for each, a finished sticker in that outline on the see-through checkerboard over its name, the picked
// one ringed in the maker's green. The tiles show one of our stickers, not the photo, which has no outline of its own
// until it is cut out. Styled in stickerStudioPage.css; the outline looks are .ie-stk-look--* in stickerStudio.css.
import { useEditorUiStore, type StickerStyleId } from '../store/useEditorUiStore';
import { STICKER_STYLES } from '../stickerMaker';

const SAMPLE_URL = './images/hero/bento-shiba.webp';

export default function StickerStylePicker({ disabled = false, onPick }: { disabled?: boolean; onPick: (id: StickerStyleId) => void }) {
  const style = useEditorUiStore((s) => s.stickerStyle);
  const picked = STICKER_STYLES.find((s) => s.id === style)?.label || 'Classic';
  return (
    <>
      <div className="maker-box-head">
        <h2 className="maker-box-title">Outline</h2>
        <span className="maker-box-value" aria-hidden="true">{picked}</span>
      </div>
      <div className="ssp-row" role="radiogroup" aria-label="Sticker style">
        {STICKER_STYLES.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={style === s.id}
            aria-label={s.label}
            className={`ssp-style${style === s.id ? ' is-on' : ''}`}
            disabled={disabled}
            onClick={() => onPick(s.id)}
          >
            <span className="ssp-tile" aria-hidden="true">
              <img className={`ie-stk-look--${s.id}`} src={SAMPLE_URL} alt="" draggable={false} />
            </span>
            <span className="ssp-name">{s.label}</span>
          </button>
        ))}
      </div>
    </>
  );
}
