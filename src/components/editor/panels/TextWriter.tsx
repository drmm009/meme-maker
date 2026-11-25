// The writing mode, where a caption's words are typed: the words large over the dimmed canvas with a
// size slider at the right, and a dock above the keyboard. The dock's pill holds the tools: Keyboard,
// Fonts, Colour, Box, Outline, Effects and Align (which steps left, centre, right), with a round
// orange Done beside it. Picking a tool puts its panel where the keyboard was (as tall as the keyboard
// last was); Keyboard, or a tap on the words, brings the keyboard back. The canvas behind updates as
// you go. New text ("NEW TEXT") opens selected, so the first letter replaces it. Done, Escape or a tap
// on the dimmed space closes it; words left empty remove the caption.
//
// Opened by Add Text (useCaptionActions), the Edit button on a selected caption (LayerToolbar) and a
// tap on the caption already selected (useCanvasInteraction), through the UI store's openWriter. It is
// the only place a caption's words are typed. Styles: textWriter.css.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { AlignCenter, AlignLeft, AlignRight, Check, Keyboard, Sparkles } from 'lucide-react';
import ModalPortal from '../../ModalPortal';
import { FONTS } from '../../../data/stickers';
import { TEXT_EFFECTS } from '../constants';
import { getContrastStroke } from '../memeEditorUtils';
import { useMemeEditorStore } from '../store/useMemeEditorStore';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { captionBgPatch } from './captionBox';
import type { CaptionBg } from './captionBox';
import type { TextCaption } from './TextControls';
import type { EditorActions } from './selection';
import { PRIMER_ID } from './textWriterKeyboard';
import './textWriter.css';

const PLACEHOLDER = 'NEW TEXT';

type Panel = 'keyboard' | 'font' | 'color' | 'box' | 'outline' | 'effects';

const TEXT_COLORS = [
  '#ffffff', '#000000', '#8e8e93', '#ff3b30', '#ff5a36', '#ff9f0a', '#ffd60a', '#30d158',
  '#00c7be', '#0a84ff', '#5e5ce6', '#bf5af2', '#ff375f', '#a2845e', '#ffb3c7', '#b4f461',
];
const OUTLINE_COLORS = ['#000000', '#ffffff', '#ff2a5f', '#ffe600', '#00f0ff', '#7c3aed'];

const ALIGNS = [
  { id: 'left', label: 'Align left', Icon: AlignLeft },
  { id: 'center', label: 'Align centre', Icon: AlignCenter },
  { id: 'right', label: 'Align right', Icon: AlignRight },
] as const;

const BOXES: { id: CaptionBg; label: string }[] = [
  { id: 'none', label: 'No box' },
  { id: 'black', label: 'Black box' },
  { id: 'white', label: 'White box' },
  { id: 'banner', label: 'Banner' },
];

// The size slider's range, in the caption's own font size (as the Style sheet's).
const SIZE_MIN = 16;
const SIZE_MAX = 160;
// The words on screen are this much of the caption's font size, kept between these.
const PREVIEW_SCALE = 0.75;
const PREVIEW_MIN = 14;
const PREVIEW_MAX = 72;

const boxOf = (c: TextCaption): CaptionBg =>
  c.bgStyle === 'banner' ? 'banner' : c.bgColor === 'black' || c.bgColor === '#000000' ? 'black' : c.bgColor === 'white' || c.bgColor === '#ffffff' ? 'white' : 'none';
const hasStroke = (c: TextCaption) => Boolean(c.stroke && c.stroke !== 'transparent' && c.stroke !== 'none');
const sameColour = (a: unknown, b: string) => String(a || '').toLowerCase() === b.toLowerCase();
const familyName = (f = '') => f.split(',')[0].replace(/["']/g, '').trim();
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
function SizeSlider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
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

export default function TextWriter({ actions }: { actions: EditorActions }) {
  const writingId: string | null = useEditorUiStore((s: { writingId: string | null }) => s.writingId);
  const closeWriter = useEditorUiStore((s: { closeWriter: () => void }) => s.closeWriter);
  const caption = useMemeEditorStore((s: { captions: TextCaption[] }) => s.captions.find((c) => c.id === writingId)) || null;
  const updateCaptionText = useMemeEditorStore((s: { updateCaptionText: (id: string, v: string | Record<string, unknown>) => void }) => s.updateCaptionText);
  const pushHistory = useMemeEditorStore((s: { pushHistory: () => void }) => s.pushHistory);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const open = Boolean(writingId && caption);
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

  // Focus the words as the writer opens: new text all selected, else the cursor at the end.
  useLayoutEffect(() => {
    if (!open) return;
    setPanel('keyboard');
    const el = fieldRef.current;
    if (!el) return;
    try {
      el.focus({ preventScroll: true });
      if (el.value === PLACEHOLDER) el.select();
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

  // The writer closes if its caption goes away (undo, delete elsewhere).
  useEffect(() => {
    if (writingId && !caption) closeWriter();
  }, [writingId, caption, closeWriter]);

  const done = () => {
    if (!writingId) return;
    const text = (fieldRef.current?.value ?? caption?.text ?? '').trim();
    closeWriter();
    if (!text) actions.handleDeleteLayer?.(writingId);
    else pushHistory();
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

  const set = (patch: Record<string, unknown>) => updateCaptionText(writingId, patch);
  const align = caption.align || 'center';
  const nextAlign = ALIGNS[(ALIGNS.findIndex((a) => a.id === align) + 1) % ALIGNS.length];
  const AlignIcon = (ALIGNS.find((a) => a.id === align) || ALIGNS[1]).Icon;
  const box = boxOf(caption);
  const strokeOn = hasStroke(caption);
  const fontSize = Number(caption.fontSize || 50);
  const text = caption.text || '';
  const boxColor = box === 'black' ? '#000000' : box === 'white' || box === 'banner' ? '#ffffff' : null;

  const look = {
    fontSize: `${Math.round(Math.min(PREVIEW_MAX, Math.max(PREVIEW_MIN, fontSize * PREVIEW_SCALE)))}px`,
    fontFamily: caption.fontFamily || 'Impact, sans-serif',
    color: caption.color || '#ffffff',
    textAlign: align,
    fontWeight: caption.bold === false ? 400 : 700,
    fontStyle: caption.italic ? 'italic' : undefined,
    WebkitTextStroke: strokeOn ? `0.06em ${caption.stroke}` : undefined,
    background: boxColor || undefined,
    padding: boxColor ? '0.12em 0.4em' : undefined,
  } as CSSProperties;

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

  const tool = (id: Panel, label: string, icon: ReactNode) => (
    <button
      key={id}
      type="button"
      className="tw-tool"
      aria-label={label}
      aria-pressed={panel === id}
      onClick={() => pick(id)}
    >
      {icon}
    </button>
  );

  let body: ReactNode = null;
  if (panel === 'font') {
    body = (
      <div className="tw-fonts" role="group" aria-label="Fonts">
        {FONTS.map((f: { id: string; family: string }) => (
          <button
            key={f.id}
            type="button"
            className="tw-font"
            style={{ fontFamily: f.family }}
            aria-pressed={familyName(caption.fontFamily) === familyName(f.family)}
            onClick={() => set({ fontFamily: f.family })}
          >
            {f.id}
          </button>
        ))}
      </div>
    );
  } else if (panel === 'color') {
    body = (
      <div className="tw-swatches" role="group" aria-label="Text colour">
        {TEXT_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            className="tw-swatch"
            style={{ background: c }}
            aria-label={`Colour ${c}`}
            aria-pressed={!caption.gradient && sameColour(caption.color || '#ffffff', c)}
            onClick={() => set({ color: c, gradient: null, ...(strokeOn && sameColour(caption.stroke, c) ? { stroke: getContrastStroke(c) } : {}) })}
          />
        ))}
        <label className="tw-swatch tw-swatch--any" aria-label="Any colour">
          <input type="color" value={/^#[0-9a-f]{6}$/i.test(caption.color || '') ? caption.color : '#ffffff'} onChange={(e) => set({ color: e.target.value, gradient: null })} />
        </label>
      </div>
    );
  } else if (panel === 'box') {
    body = (
      <div className="tw-tiles" role="group" aria-label="Box behind the words">
        {BOXES.map((b) => (
          <button
            key={b.id}
            type="button"
            className={`tw-tile tw-tile--${b.id}`}
            aria-pressed={box === b.id}
            // Picking the box it already has takes it off (captionBgPatch), so None always clears.
            onClick={() => set(captionBgPatch(caption, b.id === 'none' ? (box === 'none' ? 'none' : box) : b.id))}
          >
            <span className="tw-tile-sample" aria-hidden="true">Aa</span>
            {b.label}
          </button>
        ))}
      </div>
    );
  } else if (panel === 'outline') {
    body = (
      <div className="tw-outline">
        <div className="tw-swatches" role="group" aria-label="Outline colour">
          <button type="button" className="tw-swatch tw-swatch--none" aria-label="No outline" aria-pressed={!strokeOn} onClick={() => set({ stroke: 'transparent' })} />
          {OUTLINE_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              className="tw-swatch"
              style={{ background: c }}
              aria-label={`Outline ${c}`}
              aria-pressed={strokeOn && sameColour(caption.stroke, c)}
              onClick={() => set({ stroke: c })}
            />
          ))}
        </div>
        {strokeOn && (
          <label className="tw-range">
            <span>Thickness</span>
            <input
              type="range"
              min={1}
              max={24}
              value={Number(caption.strokeWidth || Math.max(3, Math.round(fontSize / 7)))}
              onChange={(e) => set({ strokeWidth: Number(e.target.value) })}
            />
          </label>
        )}
      </div>
    );
  } else if (panel === 'effects') {
    body = (
      <div className="tw-effects" role="group" aria-label="Effects">
        {TEXT_EFFECTS.map((e: { id: string; name: string; curve?: number; renderLabel: () => ReactNode }) => (
          <button
            key={e.id}
            type="button"
            className="tw-effect"
            aria-label={e.name}
            aria-pressed={caption.effect ? caption.effect === e.id : e.id === 'flat' && !caption.curve}
            onClick={() => set({ effect: e.id, curve: e.curve || 0 })}
          >
            {e.renderLabel()}
          </button>
        ))}
      </div>
    );
  }

  return (
    <ModalPortal>
      {primer}
      <div
        className="tw"
        role="dialog"
        aria-modal="true"
        aria-label="Write text"
        data-panel={panel}
        style={{ '--tw-keyboard': `${keyboard}px`, '--tw-panel-h': `${keyboardHeight.current || 280}px` } as CSSProperties}
      >
        <div className="tw-stage" onPointerDown={(e) => { if (e.target === e.currentTarget) done(); }}>
          <textarea
            ref={fieldRef}
            className="tw-field"
            value={text}
            onChange={(e) => updateCaptionText(writingId, e.target.value)}
            onFocus={() => setPanel('keyboard')}
            rows={1}
            aria-label="Words"
            spellCheck
            autoCapitalize="sentences"
            enterKeyHint="enter"
            style={look}
          />
          <SizeSlider value={fontSize} onChange={(v) => set({ fontSize: v })} />
        </div>

        <div className="tw-dock">
          <span className="tw-grab" aria-hidden="true" />
          {/* Tapping the bar keeps the focus where it is, so the keyboard doesn't drop under a tap. */}
          <div className="tw-bar" onMouseDown={keepFocus}>
            <div className="tw-tools" role="toolbar" aria-label="Writing tools">
              {tool('keyboard', 'Keyboard', <Keyboard size={20} strokeWidth={2.2} aria-hidden="true" />)}
              {tool('font', 'Fonts', <span className="tw-ico-aa" aria-hidden="true">Aa</span>)}
              {tool('color', 'Colour', <span className="tw-ico-wheel" aria-hidden="true" />)}
              {tool('box', 'Box', <span className="tw-ico-box" aria-hidden="true">A</span>)}
              {tool('outline', 'Outline', <span className="tw-ico-outline" aria-hidden="true">A</span>)}
              {tool('effects', 'Effects', <Sparkles size={19} strokeWidth={2.2} aria-hidden="true" />)}
              <button type="button" className="tw-tool" aria-label={`${nextAlign.label} (now ${align})`} onClick={() => set({ align: nextAlign.id })}>
                <AlignIcon size={20} strokeWidth={2.2} aria-hidden="true" />
              </button>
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
