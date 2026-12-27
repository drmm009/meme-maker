// How the writing mode (TextWriter.tsx) shows a caption's words: the caption's look as CSS on the
// big words, its effect included, as the canvas draws it (canvas/draw/text.ts,
// drawTextLineWithEffect): Shadow a dark drop shadow, Glow a cyan glow, Glitch pink and cyan copies
// either side, 3D a stack of orange (blue on dark text) copies ending in black, Hollow the letters'
// outline only. Arch and Smile bend the words along an arc, which a text field can't: `curve` says
// so, and the writer draws the words on the arc over the field (its words then see-through).
import type { CSSProperties } from 'react';
import { isColorDark } from '../../../utils/captionLayout';

export interface WriterCaption {
  fontFamily?: string;
  color?: string;
  align?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  letterSpacing?: number;
  lineHeight?: number;
  opacity?: number;
  stroke?: string;
  shadowSize?: number;
  shadowColor?: string;
  bgColor?: string;
  gradient?: [string, string] | null;
  effect?: string;
  curve?: number;
}

// A shadow under the letters: offset, blur and colour, in CSS pixels.
export interface Shade {
  x: number;
  y: number;
  blur: number;
  color: string;
}

const hasStroke = (c: WriterCaption) => Boolean(c.stroke && c.stroke !== 'transparent' && c.stroke !== 'none');

// The shadows an effect lays under words `px` tall.
export function effectShades(effect: string | undefined, color: string, px: number): Shade[] {
  if (effect === 'shadow') {
    const o = Math.max(2, Math.round(px * 0.07));
    return [{ x: o, y: o, blur: Math.max(2, Math.round(px * 0.08)), color: 'rgba(0, 0, 0, 0.85)' }];
  }
  if (effect === 'glow') {
    const b = Math.max(8, Math.round(px * 0.35));
    return [{ x: 0, y: 0, blur: b, color: '#00f0ff' }, { x: 0, y: 0, blur: Math.round(b / 2), color: '#00f0ff' }];
  }
  if (effect === 'glitch') {
    const g = Math.max(2, Math.round(px * 0.05));
    return [{ x: -g, y: 0, blur: 0, color: '#ff0055' }, { x: g, y: 0, blur: 0, color: '#00f0ff' }];
  }
  if (effect === '3d') {
    const depth = Math.max(3, Math.min(6, Math.round(px * 0.07)));
    const side = isColorDark(color) ? '#0284c7' : '#ea580c';
    return Array.from({ length: depth }, (_, i) => {
      const s = i + 1;
      return { x: s * 1.5, y: s * 1.5, blur: 0, color: s === depth ? '#000000' : side };
    });
  }
  return [];
}

const boxColourOf = (c: WriterCaption): string | null => {
  if (!c.bgColor || c.bgColor === 'none' || c.bgColor === 'transparent') return null;
  return c.bgColor === 'black' ? '#000000' : c.bgColor === 'white' ? '#ffffff' : c.bgColor;
};

// The words' CSS at `px`, the shadows under them, and how much they bend (Arch, Smile; 0 straight).
export function writerLook(c: WriterCaption, px: number): { style: CSSProperties; shades: Shade[]; curve: number } {
  const color = c.color || '#ffffff';
  const box = boxColourOf(c);
  const gradient = Array.isArray(c.gradient) && !box ? c.gradient : null;
  const hollow = c.effect === 'hollow';
  const shades = effectShades(c.effect, color, px);
  const shadowSize = Number(c.shadowSize || 0);
  if (shadowSize > 0) shades.push({ x: 0, y: 2, blur: Math.round(shadowSize * 0.6), color: c.shadowColor || '#000000' });

  const style: CSSProperties = {
    fontSize: `${px}px`,
    fontFamily: c.fontFamily || 'Impact, sans-serif',
    color,
    textAlign: (c.align || 'center') as CSSProperties['textAlign'],
    fontWeight: c.bold === false ? 400 : 700,
    fontStyle: c.italic ? 'italic' : undefined,
    textDecoration: c.underline ? 'underline' : undefined,
    letterSpacing: c.letterSpacing ? `${Number(c.letterSpacing)}em` : undefined,
    lineHeight: c.lineHeight ? Number(c.lineHeight) : undefined,
    opacity: c.opacity ?? undefined,
    WebkitTextStroke: hollow
      ? `${Math.max(2, Math.round(px * 0.05))}px ${hasStroke(c) ? c.stroke : color}`
      : hasStroke(c) ? `0.06em ${c.stroke}` : undefined,
    padding: box ? '0.12em 0.4em' : undefined,
    backgroundColor: box || undefined,
  };
  if (hollow) {
    style.color = 'transparent';
  } else if (gradient) {
    // A gradient fills the letters (the canvas draws no gradient on a box).
    Object.assign(style, { backgroundImage: `linear-gradient(90deg, ${gradient[0]}, ${gradient[1]})`, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' });
  }
  if (shades.length) {
    // See-through letters (a gradient, Hollow) would show a text shadow through them: a drop shadow
    // goes round their drawn shape instead.
    if (gradient || hollow) style.filter = shades.map((s) => `drop-shadow(${s.x}px ${s.y}px ${s.blur}px ${s.color})`).join(' ');
    else style.textShadow = shades.map((s) => `${s.x}px ${s.y}px ${s.blur}px ${s.color}`).join(', ');
  }
  return { style, shades, curve: Number(c.curve || 0) };
}

// The arc words of width `width` bend along at `curve` (-100 to 100, as the canvas's
// getCurveSagitta): its radius and the angle it spans.
export function arcOf(width: number, curve: number): { radius: number; span: number } {
  const clamped = Math.max(1, Math.min(100, Math.abs(curve)));
  const span = (clamped / 100) * (Math.PI * 0.72);
  return { radius: Math.max(10, width / span), span };
}
