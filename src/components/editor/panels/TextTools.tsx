// A text's tools and their panels, in the writing mode (TextWriter.tsx), where they sit in the dock
// above the keyboard. Six tools: Fonts (cards with "Aa" in each font, your own fonts and saved
// styles), Style (bold, italic, underline, alignment, letter and line spacing; the size is the
// writer's slider), Colour (a Solid / Gradient switch, then colours or gradients, and opacity), Box
// (cards previewing each box on a photo-like backdrop, then box colours), Outline and shadow (each a
// row of colours led by None, its slider once on) and Effects (each previewed on a card): every
// control the old Text sheet's TextControls has. One look for what's picked: white (a white chip, or
// a white ring round a colour or card). Styles: textWriter.css.
import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { AlignCenter, AlignLeft, AlignRight, Baseline, BookmarkPlus, Plus, Sparkles, X } from 'lucide-react';
import { FONTS } from '../../../data/stickers';
import { TEXT_EFFECTS } from '../constants';
import { getContrastStroke } from '../memeEditorUtils';
import { ensureFontLoaded, redrawCanvas } from '../hooks/useCustomFonts';
import { addFontFile, FONT_ACCEPT } from '../../../utils/customFonts';
import type { CustomFont } from '../../../utils/customFonts';
import { loadTextStyles, saveTextStyles, styleOf, withStyle } from '../../../utils/textStyles';
import type { SavedTextStyle } from '../../../utils/textStyles';
import { captionBgPatch } from './captionBox';
import type { CaptionBg } from './captionBox';
import type { TextCaption } from './TextControls';
import { TEXT_TOOL_LABELS } from './textToolNames';
import type { TextTool } from './textToolNames';
import './textWriter.css';

// Seventeen colours and the any-colour wheel: two rows of nine.
const TEXT_COLORS = [
  '#ffffff', '#000000', '#8e8e93', '#ff3b30', '#ff5a36', '#ff9f0a', '#ffd60a', '#30d158',
  '#00c7be', '#0a84ff', '#1e3a8a', '#5e5ce6', '#bf5af2', '#ff375f', '#a2845e', '#ffb3c7', '#b4f461',
];
const OUTLINE_COLORS = ['#000000', '#ffffff', '#ff2a5f', '#ffe600', '#00f0ff', '#7c3aed'];
const SHADOW_COLORS = ['#000000', '#ffffff', '#ff5a36', '#0a84ff', '#bf5af2'];
// A shadow's size when a colour turns it on.
const SHADOW_ON = 8;
// Box colours beyond black and white (their cards).
const BOX_COLORS = ['#ff5a36', '#ffd60a', '#0a84ff', '#30d158', '#bf5af2'];
// Two-colour fills, as the Text sheet's.
const GRADIENTS: { id: string; label: string; colors: [string, string] }[] = [
  { id: 'sunset', label: 'Sunset', colors: ['#ff5a36', '#ec4899'] },
  { id: 'gold', label: 'Gold', colors: ['#f7971e', '#ffd200'] },
  { id: 'ocean', label: 'Ocean', colors: ['#00c6ff', '#0072ff'] },
  { id: 'neon', label: 'Neon', colors: ['#39ff14', '#00f0ff'] },
  { id: 'fire', label: 'Fire', colors: ['#ff0000', '#ffcc00'] },
  { id: 'grape', label: 'Grape', colors: ['#8e2de2', '#ff6ec4'] },
];
const sameGradient = (a: unknown, b: [string, string]) => Array.isArray(a) && a[0] === b[0] && a[1] === b[1];

const ALIGNS = [
  { id: 'left', label: 'Align left', Icon: AlignLeft },
  { id: 'center', label: 'Align centre', Icon: AlignCenter },
  { id: 'right', label: 'Align right', Icon: AlignRight },
] as const;

const BOXES: { id: CaptionBg; label: string; name: string }[] = [
  { id: 'none', label: 'No box', name: 'None' },
  { id: 'black', label: 'Black box', name: 'Black' },
  { id: 'white', label: 'White box', name: 'White' },
  { id: 'banner', label: 'Banner', name: 'Banner' },
];

const boxOf = (c: TextCaption): CaptionBg =>
  c.bgStyle === 'banner' ? 'banner' : c.bgColor === 'black' || c.bgColor === '#000000' ? 'black' : c.bgColor === 'white' || c.bgColor === '#ffffff' ? 'white' : 'none';
const hasStroke = (c: TextCaption) => Boolean(c.stroke && c.stroke !== 'transparent' && c.stroke !== 'none');
const sameColour = (a: unknown, b: string) => String(a || '').toLowerCase() === b.toLowerCase();
const familyName = (f = '') => f.split(',')[0].replace(/["']/g, '').trim();

// A slider in a panel: its label, an iOS track (white up to the knob, --fill) and its value.
function PanelSlider({ label, min, max, step = 1, value, format, onChange }: {
  label: string; min: number; max: number; step?: number; value: number; format: (v: number) => string; onChange: (v: number) => void;
}) {
  const fill = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  return (
    <label className="tw-range">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} style={{ '--fill': `${fill}%` } as CSSProperties} onChange={(e) => onChange(Number(e.target.value))} />
      <output>{format(value)}</output>
    </label>
  );
}

// A group in a panel, under a small heading.
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="tw-sec" aria-label={title}>
      {/* A <p>: the app's global heading rules would make an <h3> large. */}
      <p className="tw-heading" aria-hidden="true">{title}</p>
      {children}
    </section>
  );
}

// A round colour, ringed in white when it is the one in use.
function Swatch({ colour, label, on, onPick }: { colour: string; label: string; on: boolean; onPick: () => void }) {
  return <button type="button" className="tw-swatch" style={{ background: colour }} aria-label={label} aria-pressed={on} onClick={onPick} />;
}

// A font: a big "Aa" in it over its name; white when it is the caption's.
function FontCard({ name, family, on, onPick }: { name: string; family: string; on: boolean; onPick: () => void }) {
  return (
    <button type="button" className="tw-font" aria-label={name} aria-pressed={on} onClick={onPick}>
      <span className="tw-font-aa" style={{ fontFamily: family }} aria-hidden="true">Aa</span>
      <span className="tw-font-name" aria-hidden="true">{name}</span>
    </button>
  );
}

const TOOLS: { id: TextTool; icon: ReactNode }[] = [
  { id: 'font', icon: <span className="tw-ico-aa" aria-hidden="true">Aa</span> },
  { id: 'style', icon: <Baseline size={20} strokeWidth={2.2} aria-hidden="true" /> },
  { id: 'color', icon: <span className="tw-ico-wheel" aria-hidden="true" /> },
  { id: 'box', icon: <span className="tw-ico-box" aria-hidden="true">A</span> },
  { id: 'outline', icon: <span className="tw-ico-outline" aria-hidden="true">A</span> },
  { id: 'effects', icon: <Sparkles size={19} strokeWidth={2.2} aria-hidden="true" /> },
];

// The six tool buttons, the `active` one lit.
export function TextToolButtons({ active, onPick }: { active: string | null; onPick: (tool: TextTool) => void }) {
  return (
    <>
      {TOOLS.map((t) => (
        <button key={t.id} type="button" className="tw-tool" aria-label={TEXT_TOOL_LABELS[t.id]} aria-pressed={active === t.id} onClick={() => onPick(t.id)}>
          {t.icon}
        </button>
      ))}
    </>
  );
}

// One tool's panel for `caption`, changes made through `set`.
// fonts: the editor's list of uploaded fonts (the image editor's UI store's, or the video editor's).
// banner: whether Box offers the full-width banner (the video editor's text has none).
export function TextToolPanel({ tool, caption, set, fonts, banner = true }: {
  tool: TextTool;
  caption: TextCaption;
  set: (patch: Record<string, unknown>) => void;
  fonts: { list: CustomFont[]; onChange: (fonts: CustomFont[]) => void };
  banner?: boolean;
}) {
  const { list: customFonts, onChange: setCustomFonts } = fonts;
  const [styles, setStyles] = useState<SavedTextStyle[]>(() => loadTextStyles());
  const [fontError, setFontError] = useState('');
  // Colour's Solid / Gradient switch: the caption's own until one is picked.
  const [fill, setFill] = useState<'solid' | 'gradient' | null>(null);
  const fillMode = fill ?? (caption.gradient ? 'gradient' : 'solid');

  const align = caption.align || 'center';
  const box = boxOf(caption);
  const strokeOn = hasStroke(caption);
  const fontSize = Number(caption.fontSize || 50);
  const anyBox = Boolean(caption.bgColor && caption.bgColor !== 'none' && caption.bgColor !== 'transparent');
  const shadowSize = Number(caption.shadowSize || 0);

  const keepStyles = (list: SavedTextStyle[]) => {
    setStyles(list);
    saveTextStyles(list);
  };
  const pickFont = (css: string) => {
    set({ fontFamily: css });
    ensureFontLoaded(css);
  };
  const uploadFont = (file: File | undefined) => {
    if (!file) return;
    setFontError('');
    addFontFile(file)
      .then((font) => {
        setCustomFonts([...customFonts.filter((f) => f.family !== font.family), font]);
        redrawCanvas();
        set({ fontFamily: font.css });
      })
      .catch(() => setFontError("That file isn't a font this browser can read (use .ttf, .otf, .woff or .woff2)."));
  };

  let body: ReactNode = null;
  if (tool === 'font') {
    body = (
      <div className="tw-stack">
        <div className="tw-fonts" role="group" aria-label="Fonts">
          {FONTS.map((f: { id: string; family: string }) => (
            <FontCard key={f.id} name={f.id} family={f.family} on={familyName(caption.fontFamily) === familyName(f.family)} onPick={() => pickFont(f.family)} />
          ))}
          {customFonts.map((f) => (
            <FontCard key={f.family} name={f.family} family={f.css} on={caption.fontFamily === f.css} onPick={() => pickFont(f.css)} />
          ))}
          <label className="tw-font tw-font--upload">
            <span className="tw-font-aa" aria-hidden="true"><Plus size={20} strokeWidth={2.4} /></span>
            <span className="tw-font-name">Your font</span>
            <input type="file" accept={FONT_ACCEPT} aria-label="Upload your own font" hidden onChange={(e) => { uploadFont(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
        </div>
        {fontError && <p className="tw-note" role="alert">{fontError}</p>}
        <Section title="My styles">
          <div className="tw-styles" role="group" aria-label="Saved text styles">
            <button type="button" className="tw-style-save" onClick={() => keepStyles(withStyle(styles, styleOf(caption as Record<string, unknown>), `style-${Date.now()}`))}>
              <BookmarkPlus size={16} aria-hidden="true" />
              Save this style
            </button>
            {styles.map((st, i) => (
              <span key={st.id} className="tw-style">
                <button
                  type="button"
                  className="tw-style-use"
                  aria-label={`Use saved style ${i + 1}`}
                  onClick={() => set(st.style as Record<string, unknown>)}
                  style={{
                    fontFamily: String(st.style.fontFamily || 'Impact, sans-serif'),
                    color: String(st.style.color || '#ffffff'),
                    fontWeight: st.style.bold === false ? 400 : 800,
                    fontStyle: st.style.italic ? 'italic' : 'normal',
                    WebkitTextStroke: st.style.stroke && st.style.stroke !== 'transparent' ? `1px ${String(st.style.stroke)}` : undefined,
                  }}
                >
                  Aa
                </button>
                <button type="button" className="tw-style-remove" aria-label={`Remove saved style ${i + 1}`} onClick={() => keepStyles(styles.filter((x) => x.id !== st.id))}>
                  <X size={12} strokeWidth={2.6} aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        </Section>
      </div>
    );
  } else if (tool === 'style') {
    body = (
      <div className="tw-stack">
        <div className="tw-format">
          <div className="tw-seg" role="group" aria-label="Text format">
            <button type="button" className="tw-seg-btn" aria-label="Bold" aria-pressed={caption.bold !== false} onClick={() => set({ bold: caption.bold === false })}>
              <span className="tw-glyph tw-glyph--bold" aria-hidden="true">B</span>
            </button>
            <button type="button" className="tw-seg-btn" aria-label="Italic" aria-pressed={Boolean(caption.italic)} onClick={() => set({ italic: !caption.italic })}>
              <span className="tw-glyph tw-glyph--italic" aria-hidden="true">I</span>
            </button>
            <button type="button" className="tw-seg-btn" aria-label="Underline" aria-pressed={Boolean(caption.underline)} onClick={() => set({ underline: !caption.underline })}>
              <span className="tw-glyph tw-glyph--underline" aria-hidden="true">U</span>
            </button>
          </div>
          <div className="tw-seg" role="radiogroup" aria-label="Alignment">
            {ALIGNS.map(({ id, label, Icon }) => (
              <button key={id} type="button" role="radio" className="tw-seg-btn" aria-label={label} aria-checked={align === id} onClick={() => set({ align: id })}>
                <Icon size={18} strokeWidth={2.2} aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
        <Section title="Spacing">
          <PanelSlider label="Letters" min={-0.05} max={0.5} step={0.01} value={Number(caption.letterSpacing || 0)} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => set({ letterSpacing: v })} />
          <PanelSlider label="Lines" min={0.8} max={2} step={0.05} value={Number(caption.lineHeight || 1.2)} format={(v) => `${v.toFixed(2)}×`} onChange={(v) => set({ lineHeight: v })} />
        </Section>
      </div>
    );
  } else if (tool === 'color') {
    body = (
      <div className="tw-stack">
        <div className="tw-seg tw-seg--words" role="radiogroup" aria-label="Fill">
          <button type="button" role="radio" className="tw-seg-btn" aria-checked={fillMode === 'solid'} onClick={() => setFill('solid')}>Solid</button>
          <button type="button" role="radio" className="tw-seg-btn" aria-checked={fillMode === 'gradient'} onClick={() => setFill('gradient')}>Gradient</button>
        </div>
        {fillMode === 'solid' ? (
          <div className="tw-swatches" role="group" aria-label="Text colour">
            <label className="tw-swatch tw-swatch--any" aria-label="Any colour">
              <input type="color" value={/^#[0-9a-f]{6}$/i.test(caption.color || '') ? caption.color : '#ffffff'} onChange={(e) => set({ color: e.target.value, gradient: null })} />
            </label>
            {TEXT_COLORS.map((c) => (
              <Swatch
                key={c}
                colour={c}
                label={`Colour ${c}`}
                on={!caption.gradient && sameColour(caption.color || '#ffffff', c)}
                onPick={() => set({ color: c, gradient: null, ...(strokeOn && sameColour(caption.stroke, c) ? { stroke: getContrastStroke(c) } : {}) })}
              />
            ))}
          </div>
        ) : (
          <div className="tw-gradients" role="group" aria-label="Text gradient">
            {GRADIENTS.map((g) => (
              <button
                key={g.id}
                type="button"
                className="tw-gradient"
                style={{ background: `linear-gradient(120deg, ${g.colors[0]}, ${g.colors[1]})` }}
                aria-label={`${g.label} gradient`}
                aria-pressed={sameGradient(caption.gradient, g.colors)}
                onClick={() => set({ gradient: g.colors })}
              >
                {g.label}
              </button>
            ))}
          </div>
        )}
        <PanelSlider label="Opacity" min={0.1} max={1} step={0.05} value={Number(caption.opacity ?? 1)} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => set({ opacity: v })} />
      </div>
    );
  } else if (tool === 'box') {
    body = (
      <div className="tw-stack">
        <div className="tw-boxes" role="group" aria-label="Box behind the words">
          {BOXES.filter((b) => banner || b.id !== 'banner').map((b) => (
            <button
              key={b.id}
              type="button"
              className={`tw-card tw-box tw-box--${b.id}`}
              aria-label={b.label}
              aria-pressed={b.id === 'none' ? !anyBox : anyBox && box === b.id}
              // None clears any box; picking the box it already has takes it off (captionBgPatch).
              onClick={() => set(captionBgPatch(caption, b.id))}
            >
              <span className="tw-card-stage tw-box-stage" aria-hidden="true"><span className="tw-box-word">Aa</span></span>
              <span className="tw-card-name" aria-hidden="true">{b.name}</span>
            </button>
          ))}
        </div>
        <Section title="Box colour">
          <div className="tw-swatches" role="group" aria-label="Box colour">
            {BOX_COLORS.map((c) => (
              <Swatch
                key={c}
                colour={c}
                label={`Box ${c}`}
                on={sameColour(caption.bgColor, c)}
                onPick={() => set({ bgColor: c, bgStyle: caption.bgStyle === 'banner' ? 'banner' : 'box', color: getContrastStroke(c), stroke: 'transparent' })}
              />
            ))}
          </div>
        </Section>
      </div>
    );
  } else if (tool === 'outline') {
    body = (
      <div className="tw-stack">
        <Section title="Outline">
          <div className="tw-swatches" role="group" aria-label="Outline colour">
            <button type="button" className="tw-swatch tw-swatch--none" aria-label="No outline" aria-pressed={!strokeOn} onClick={() => set({ stroke: 'transparent' })} />
            {OUTLINE_COLORS.map((c) => (
              <Swatch key={c} colour={c} label={`Outline ${c}`} on={strokeOn && sameColour(caption.stroke, c)} onPick={() => set({ stroke: c })} />
            ))}
          </div>
          {strokeOn && (
            <PanelSlider label="Thickness" min={1} max={24} value={Number(caption.strokeWidth || Math.max(3, Math.round(fontSize / 7)))} format={(v) => `${Math.round(v)}px`} onChange={(v) => set({ strokeWidth: v })} />
          )}
        </Section>
        <Section title="Shadow">
          <div className="tw-swatches" role="group" aria-label="Shadow colour">
            <button type="button" className="tw-swatch tw-swatch--none" aria-label="No shadow" aria-pressed={shadowSize === 0} onClick={() => set({ shadowSize: 0 })} />
            {SHADOW_COLORS.map((c) => (
              <Swatch
                key={c}
                colour={c}
                label={`Shadow ${c}`}
                on={shadowSize > 0 && sameColour(caption.shadowColor || '#000000', c)}
                // A colour turns the shadow on, at a soft size if it was off.
                onPick={() => set({ shadowColor: c, ...(shadowSize > 0 ? {} : { shadowSize: SHADOW_ON }) })}
              />
            ))}
          </div>
          {shadowSize > 0 && (
            <PanelSlider label="Size" min={1} max={30} value={shadowSize} format={(v) => `${Math.round(v)}px`} onChange={(v) => set({ shadowSize: v })} />
          )}
        </Section>
      </div>
    );
  } else if (tool === 'effects') {
    body = (
      <div className="tw-effects" role="group" aria-label="Effects">
        {TEXT_EFFECTS.map((e: { id: string; name: string; curve?: number; renderLabel: () => ReactNode }) => (
          <button
            key={e.id}
            type="button"
            className="tw-card tw-effect"
            aria-label={e.name}
            aria-pressed={caption.effect ? caption.effect === e.id : e.id === 'flat' && !caption.curve}
            onClick={() => set({ effect: e.id, curve: e.curve || 0 })}
          >
            <span className="tw-card-stage tw-effect-stage" aria-hidden="true">{e.renderLabel()}</span>
          </button>
        ))}
      </div>
    );
  }

  return <>{body}</>;
}
