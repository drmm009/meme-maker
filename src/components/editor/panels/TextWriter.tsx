// The writing mode, where a caption's words are typed: the words large over the dimmed canvas with a
// size slider at the right, and a dock above the keyboard. The dock's pill holds Keyboard and the
// text's six tools (TextTools.tsx, shared with the editor's selected-text toolbar), with a round
// Done beside them. Picking a tool puts its panel where the keyboard was (as tall as the
// keyboard last was); Keyboard, or a tap on the words, brings the keyboard back. The canvas behind updates as
// you go. New text ("NEW TEXT") opens selected, so the first letter replaces it. Done, Escape or a tap
// on the dimmed space closes it; words left empty remove the caption.
//
// Opened by Add Text (useCaptionActions), the Edit button on a selected caption (LayerToolbar) and a
// tap on the caption already selected (useCanvasInteraction), through the UI store's openWriter. It is
// the only place a caption's words are typed. The video editor's text uses the same WritingMode
// (video-editor/VideoTextWriter.tsx), with its own size range, fonts and no banner box.
// Styles: textWriter.css.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import { Check, Keyboard } from 'lucide-react';
import ModalPortal from '../../ModalPortal';
import { useMemeEditorStore } from '../store/useMemeEditorStore';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { EDITOR_MODES } from '../editorModes';
import { isSampleText } from '../sampleText';
import type { MakerId } from '../../makers/MakerArt';
import type { TextCaption } from './TextControls';
import { TextToolButtons, TextToolPanel } from './TextTools';
import type { TextTool } from './textToolNames';
import type { EditorActions } from './selection';
import type { CustomFont } from '../../../utils/customFonts';
import { PRIMER_ID } from './textWriterKeyboard';
import { arcOf, writerLook } from './writerLook';
import type { Shade } from './writerLook';
import './textWriter.css';

const PLACEHOLDER = 'NEW TEXT';

type Panel = 'keyboard' | TextTool;

// The size slider's range, in the caption's own font size (as the Style sheet's).
const SIZE_RANGE: [number, number] = [16, 160];
// The words on screen are this much of the caption's font size, kept between these.
const PREVIEW_SCALE = 0.75;
const PREVIEW_MIN = 14;
const PREVIEW_MAX = 72;
// A tool's panel is as tall as the keyboard was, but no taller than this (a phone's keyboard can be
// half the screen) or a third of the screen (textWriter.css).
const PANEL_MAX = 240;

const keepFocus = (e: ReactMouseEvent | ReactPointerEvent) => e.preventDefault();

// How far the on-screen keyboard reaches up from the bottom of the window.
function useKeyboardInset(active: boolean): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!active || !vv) return;
    const update = () => setInset(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, [active]);
  return inset;
}

// The size slider, standing at the right: a wedge (thin at the foot, wide at the top) with a white
// knob. It never takes the focus, so the keyboard stays up while it moves.
function SizeSlider({ value, range: [SIZE_MIN, SIZE_MAX], onChange }: { value: number; range: [number, number]; onChange: (v: number) => void }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const at = (clientY: number) => {
    const box = trackRef.current?.getBoundingClientRect();
    if (!box || box.height <= 0) return value;
    const t = 1 - Math.min(1, Math.max(0, (clientY - box.top) / box.height));
    return Math.round(SIZE_MIN + t * (SIZE_MAX - SIZE_MIN));
  };
  const frac = (Math.min(SIZE_MAX, Math.max(SIZE_MIN, value)) - SIZE_MIN) / (SIZE_MAX - SIZE_MIN);
  const onKey = (e: ReactKeyboardEvent) => {
    const step = e.shiftKey ? 10 : 2;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') onChange(Math.min(SIZE_MAX, value + step));
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') onChange(Math.max(SIZE_MIN, value - step));
    else return;
    e.preventDefault();
  };
  return (
    <div
      ref={trackRef}
      className="tw-size"
      role="slider"
      tabIndex={-1}
      aria-label="Text size"
      aria-orientation="vertical"
      aria-valuemin={SIZE_MIN}
      aria-valuemax={SIZE_MAX}
      aria-valuenow={Math.round(value)}
      onKeyDown={onKey}
      onMouseDown={keepFocus}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        onChange(at(e.clientY));
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) onChange(at(e.clientY));
      }}
    >
      <span className="tw-size-wedge" aria-hidden="true" />
      <span className="tw-size-knob" aria-hidden="true" style={{ top: `${(1 - frac) * 100}%` }} />
    </div>
  );
}

// Arch and Smile: the words drawn bent along their arc over the field (whose own words go
// see-through while typing goes on in it), with the caption's fill, outline and shadows.
function CurvedWords({ text, style, shades, curve, px }: { text: string; style: CSSProperties; shades: Shade[]; curve: number; px: number }) {
  const line = text.replace(/\s*\n\s*/g, ' ');
  const font = `${style.fontStyle || ''} ${style.fontWeight || 700} ${px}px ${style.fontFamily}`;
  let width = line.length * px * 0.55;
  try {
    const ctx = document.createElement('canvas').getContext('2d');
    if (ctx) {
      ctx.font = font;
      width = ctx.measureText(line).width;
    }
  } catch {
    // jsdom has no canvas: the guess above stands.
  }
  width += line.length * px * Number(String(style.letterSpacing || '0').replace('em', '') || 0);
  const { radius, span } = arcOf(Math.max(1, width), curve);
  const half = span / 2;
  const sag = radius * (1 - Math.cos(half));
  const w = Math.max(2 * radius * Math.sin(half), width * 0.6) + px * 1.2;
  const h = sag + px * 1.6;
  const arch = curve > 0;
  const cx = w / 2;
  const cy = arch ? px * 1.1 + radius : h - px * 0.35 - radius;
  const ex = radius * Math.sin(half);
  const ey = arch ? cy - radius * Math.cos(half) : cy + radius * Math.cos(half);
  const path = `M ${cx - ex} ${ey} A ${radius} ${radius} 0 0 ${arch ? 1 : 0} ${cx + ex} ${ey}`;
  const hollow = style.color === 'transparent' && !style.backgroundImage;
  const stroke = typeof style.WebkitTextStroke === 'string' ? style.WebkitTextStroke.split(' ').slice(1).join(' ') : '';
  const gradient = typeof style.backgroundImage === 'string' ? style.backgroundImage.match(/#[0-9a-f]{3,8}|rgba?\([^)]*\)/gi) : null;
  return (
    <svg
      className="tw-curve"
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden="true"
      style={{ filter: shades.length ? shades.map((s) => `drop-shadow(${s.x}px ${s.y}px ${s.blur}px ${s.color})`).join(' ') : undefined, opacity: style.opacity }}
    >
      <defs>
        <path id="tw-arc" d={path} />
        {gradient && gradient.length >= 2 && (
          <linearGradient id="tw-fill" x1="0" x2="1">
            <stop offset="0" stopColor={gradient[0]} />
            <stop offset="1" stopColor={gradient[1]} />
          </linearGradient>
        )}
      </defs>
      <text
        textAnchor="middle"
        fontSize={px}
        fill={hollow ? 'none' : gradient ? 'url(#tw-fill)' : String(style.color)}
        stroke={stroke || 'none'}
        strokeWidth={stroke ? (hollow ? Math.max(2, Math.round(px * 0.05)) : px * 0.12) : 0}
        paintOrder="stroke fill"
        strokeLinejoin="round"
        style={{ fontFamily: style.fontFamily, fontWeight: style.fontWeight, fontStyle: style.fontStyle, letterSpacing: style.letterSpacing, textDecoration: style.textDecoration }}
      >
        <textPath href="#tw-arc" startOffset="50%">{line}</textPath>
      </text>
    </svg>
  );
}

// The image editor's writer: the caption the UI store's writingId names.
export default function TextWriter({ actions }: { actions: EditorActions }) {
  const writingId = useEditorUiStore((s) => s.writingId);
  const closeWriter = useEditorUiStore((s) => s.closeWriter);
  const caption = useMemeEditorStore((s) => s.captions.find((c) => c.id === writingId)) || null;
  const updateCaptionText = useMemeEditorStore((s) => s.updateCaptionText);
  const pushHistory = useMemeEditorStore((s) => s.pushHistory);
  const customFonts = useEditorUiStore((s) => s.customFonts);
  const setCustomFonts = useEditorUiStore((s) => s.setCustomFonts);
  const { maker } = EDITOR_MODES[useEditorUiStore((s) => s.mode)];
  const template = useMemeEditorStore((s) => s.activeTemplate);

  // The writer closes if its caption goes away (undo, delete elsewhere).
  useEffect(() => {
    if (writingId && !caption) closeWriter();
  }, [writingId, caption, closeWriter]);

  return (
    <WritingMode
      caption={writingId ? caption : null}
      onText={(text) => writingId && updateCaptionText(writingId, text)}
      onSet={(patch) => writingId && updateCaptionText(writingId, patch)}
      onDone={(text) => {
        if (!writingId) return;
        closeWriter();
        if (!text) actions.handleDeleteLayer?.(writingId);
        else pushHistory();
      }}
      fonts={{ list: customFonts, onChange: setCustomFonts }}
      maker={maker}
      typeOver={Boolean(caption && isSampleText(caption.text, template))}
    />
  );
}

export interface WritingModeProps {
  // The text being written, or null when the writer is shut.
  caption: TextCaption | null;
  onText: (text: string) => void;
  onSet: (patch: Record<string, unknown>) => void;
  // Done, Escape or a tap on the dimmed space, with the words as left (trimmed; empty means remove).
  onDone: (text: string) => void;
  // The size slider's range in the text's own font size, and how big the words show for a size.
  sizeRange?: [number, number];
  previewScale?: number;
  // The editor's uploaded fonts (Fonts lists them; Your font adds one).
  fonts: { list: CustomFont[]; onChange: (fonts: CustomFont[]) => void };
  // Whether the Box tool offers the full-width banner.
  banner?: boolean;
  // The maker whose colour it is in (it is drawn over the page, outside the editor), else the app's orange.
  maker?: MakerId;
  // The words are only a sample (TOP TEXT, a template's own): it opens with them selected, for the first letter to
  // replace. A tap puts the cursor among them instead.
  typeOver?: boolean;
}

// The writing mode itself, for either editor's text: its words through onText, its look onSet.
export function WritingMode({ caption, onText, onSet, onDone, sizeRange = SIZE_RANGE, previewScale = PREVIEW_SCALE, fonts, banner = true, maker, typeOver = false }: WritingModeProps) {
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const open = Boolean(caption);
  const writingId = caption?.id ?? null;
  const keyboard = useKeyboardInset(open);
  const [panel, setPanel] = useState<Panel>('keyboard');
  // The keyboard's height when it was last up, so a tool's panel takes its place at the same size.
  const keyboardHeight = useRef(0);
  if (keyboard > 120) keyboardHeight.current = keyboard;

  // The keyboard put away by the phone (Android's back, iOS's hide key) while it was the tool: Fonts
  // takes its place, so the dock isn't left empty. The words let go of the focus too, so a tap on
  // them brings the keyboard back (Android keeps a field focused with its keyboard hidden).
  const lastKeyboard = useRef(0);
  useEffect(() => {
    const was = lastKeyboard.current;
    lastKeyboard.current = keyboard;
    if (open && panel === 'keyboard' && was > 120 && keyboard < 60) {
      setPanel('font');
      fieldRef.current?.blur();
    }
  }, [keyboard, open, panel]);

  const typeOverNow = useRef(typeOver);
  typeOverNow.current = typeOver;
  // Focus the words as the writer opens: new or sample text all selected, else the cursor at the end.
  useLayoutEffect(() => {
    if (!open) return;
    setPanel('keyboard');
    const el = fieldRef.current;
    if (!el) return;
    try {
      el.focus({ preventScroll: true });
      if (el.value === PLACEHOLDER || typeOverNow.current) el.select();
      else el.setSelectionRange(el.value.length, el.value.length);
    } catch {
      // Focus fallback
    }
  }, [open, writingId]);

  // The field grows with its words (CSS field-sizing does it too, where the browser has it).
  const words = caption?.text || '';
  useLayoutEffect(() => {
    const el = fieldRef.current;
    if (!open || !el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [open, words, caption?.fontFamily, caption?.fontSize]);

  const done = () => {
    if (!writingId) return;
    onDone((fieldRef.current?.value ?? caption?.text ?? '').trim());
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        done();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // The field the opening tap focuses on iOS, so the keyboard comes up (textWriterKeyboard.ts).
  const primer = <input id={PRIMER_ID} className="tw-primer" aria-hidden="true" tabIndex={-1} autoComplete="off" />;

  if (!open || !caption || !writingId) return <ModalPortal>{primer}</ModalPortal>;

  const set = onSet;
  const fontSize = Number(caption.fontSize || 50);
  const text = caption.text || '';

  const px = Math.round(Math.min(PREVIEW_MAX, Math.max(PREVIEW_MIN, fontSize * previewScale)));
  const shown = writerLook(caption as Parameters<typeof writerLook>[0], px);
  const curved = shown.curve !== 0 && text.trim() !== '';
  // Bent words are drawn over the field; its own letters go see-through (the caret stays).
  const look: CSSProperties = curved
    ? { ...shown.style, color: 'transparent', WebkitTextStroke: undefined, textShadow: undefined, filter: undefined, backgroundImage: undefined }
    : shown.style;

  // A tool: its panel opens in the keyboard's place (the words lose the focus, so the keyboard goes).
  const pick = (next: Panel) => {
    if (next === 'keyboard' || next === panel) {
      setPanel('keyboard');
      fieldRef.current?.focus({ preventScroll: true });
      return;
    }
    setPanel(next);
    fieldRef.current?.blur();
  };

  const body = panel !== 'keyboard' ? <TextToolPanel tool={panel} caption={caption} set={set} fonts={fonts} banner={banner} /> : null;

  return (
    <ModalPortal>
      {primer}
      <div
        className="tw"
        data-maker={maker}
        role="dialog"
        aria-modal="true"
        aria-label="Write text"
        data-panel={panel}
        style={{ '--tw-keyboard': `${keyboard}px`, '--tw-panel-h': `${Math.min(keyboardHeight.current || PANEL_MAX, PANEL_MAX)}px` } as CSSProperties}
      >
        <div className="tw-stage" onPointerDown={(e) => { if (e.target === e.currentTarget) done(); }}>
          <div className="tw-words">
          <textarea
            ref={fieldRef}
            className="tw-field"
            value={text}
            onChange={(e) => onText(e.target.value)}
            onFocus={() => setPanel('keyboard')}
            rows={1}
            aria-label="Words"
            spellCheck
            autoCapitalize="sentences"
            enterKeyHint="enter"
            style={look}
          />
          {curved && <CurvedWords text={text} style={shown.style} shades={shown.shades} curve={shown.curve} px={px} />}
          </div>
          <SizeSlider value={fontSize} range={sizeRange} onChange={(v) => set({ fontSize: v })} />
        </div>

        <div className="tw-dock">
          <span className="tw-grab" aria-hidden="true" />
          {/* Tapping the bar keeps the focus where it is, so the keyboard doesn't drop under a tap. */}
          <div className="tw-bar" onMouseDown={keepFocus}>
            <div className="tw-tools" role="toolbar" aria-label="Writing tools">
              <button type="button" className="tw-tool" aria-label="Keyboard" aria-pressed={panel === 'keyboard'} onClick={() => pick('keyboard')}>
                <Keyboard size={20} strokeWidth={2.2} aria-hidden="true" />
              </button>
              <TextToolButtons active={panel} onPick={pick} />
            </div>
            <button type="button" className="tw-done" aria-label="Done" onClick={done}>
              <Check size={24} strokeWidth={3} aria-hidden="true" />
            </button>
          </div>
          {body && <div className="tw-panel">{body}</div>}
        </div>
      </div>
    </ModalPortal>
  );
}
