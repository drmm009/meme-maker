// The MemeLime slice (geometry and timeline in limeGeometry.ts). Whole and still until `playKey` changes (and
// once when it mounts): then it plays its cut → morph → join animation once, or over and over with `loop`
// (only the part where it moves, LIME_MOVING, with a short rest whole between, as the editors' loader). Still for prefers-reduced-motion.
import { useEffect, useId, useMemo, useRef } from 'react';
import {
  buildPieces,
  frameAt,
  JUICE_PATH,
  LIME_COLORS as C,
  loopTime,
  LIME_SECONDS,
  mixShapes,
  pathData,
  PIECE_CENTER,
  pieceTransform,
  SEGMENT_PATHS,
  segmentLines,
  STROKES,
  type LimeFrame,
  type LimePiece,
} from './limeGeometry';
import './limeMark.css';

// The pith (and the lines drawn on morphing pieces) is black, or what --slice-pith says: white on the light
// theme (limeMark.css).
const PITH = `var(--slice-pith, ${C.pith})`;

let piecesCache: LimePiece[] | null = null;
const getPieces = () => (piecesCache ??= buildPieces());

interface PieceEls {
  rind: SVGPathElement | null;
  pith: SVGPathElement | null;
  flesh: SVGPathElement | null;
  line: SVGPathElement | null;
}

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function ringTransform(frame: LimeFrame): string {
  return `rotate(${frame.rotate.toFixed(2)}) scale(${frame.scale.toFixed(4)})`;
}

interface Props {
  /** Width and height in CSS pixels. Flying pieces spill outside this box. */
  size?: number;
  /** Change it to play the animation again. */
  playKey?: number;
  /** Play the animation over and over, until unmounted. */
  loop?: boolean;
  className?: string;
}

export default function LimeMark({ size = 34, playKey = 0, loop = false, className }: Props) {
  const id = `lime${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const pieces = getPieces();
  const rest = useMemo(() => frameAt(0), []);
  const ringRef = useRef<SVGGElement>(null);
  const linesRef = useRef<SVGGElement>(null);
  const detailRef = useRef<SVGGElement>(null);
  const els = useRef<PieceEls[]>([]);

  useEffect(() => {
    if (reducedMotion()) return undefined;
    const draw = (t: number) => {
      const frame = frameAt(t);
      ringRef.current?.setAttribute('transform', ringTransform(frame));
      linesRef.current?.setAttribute('opacity', frame.lineOpacity.toFixed(3));
      detailRef.current?.setAttribute('opacity', frame.detailOpacity.toFixed(3));
      pieces.forEach((piece, i) => {
        const e = els.current[i];
        if (!e) return;
        const pf = frame.pieces[i];
        const flesh = mixShapes(piece.flesh[pf.from], piece.flesh[pf.to], pf.mix);
        const transform = pieceTransform(piece.angle, pf);
        e.rind?.setAttribute('d', pathData(mixShapes(piece.rind[pf.from], piece.rind[pf.to], pf.mix)));
        e.pith?.setAttribute('d', pathData(mixShapes(piece.pith[pf.from], piece.pith[pf.to], pf.mix)));
        e.flesh?.setAttribute('d', pathData(flesh));
        e.line?.setAttribute('d', frame.lineOpacity > 0 ? segmentLines(flesh) : '');
        for (const el of [e.rind, e.pith, e.flesh, e.line]) el?.setAttribute('transform', transform);
      });
    };
    let raf = 0;
    let start: number | null = null;
    const step = (now: number) => {
      if (start === null) start = now;
      const elapsed = (now - start) / 1000;
      const t = loop ? loopTime(elapsed) : elapsed;
      draw(t);
      if (loop || t < LIME_SECONDS) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      draw(0);
    };
  }, [playKey, loop, pieces]);

  const set = (i: number, key: keyof PieceEls) => (el: SVGPathElement | null) => {
    els.current[i] ??= { rind: null, pith: null, flesh: null, line: null };
    els.current[i][key] = el;
  };
  const layer = (key: keyof PieceEls, shapes: (p: LimePiece) => string) =>
    pieces.map((p, i) => (
      <path key={i} ref={set(i, key)} d={shapes(p)} transform={pieceTransform(p.angle, rest.pieces[i])} />
    ));

  return (
    <svg
      className={className ? `lime-mark ${className}` : 'lime-mark'}
      width={size}
      height={size}
      viewBox="-66 -66 132 132"
      overflow="visible"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {/* In each piece's own frame the slice's center is at (-PIECE_CENTER, 0). */}
        <radialGradient id={`${id}r`} gradientUnits="userSpaceOnUse" cx={-PIECE_CENTER} cy="0" r="64">
          <stop offset="0.9" stopColor={C.rindLight} />
          <stop offset="1" stopColor={C.rindDark} />
        </radialGradient>
        <radialGradient id={`${id}f`} gradientUnits="userSpaceOnUse" cx={-PIECE_CENTER} cy="0" r="58">
          <stop offset="0.1" stopColor={C.fleshCenter} />
          <stop offset="1" stopColor={C.fleshEdge} />
        </radialGradient>
      </defs>
      <g ref={ringRef} transform={ringTransform(rest)}>
        <g fill={`url(#${id}r)`} stroke={`url(#${id}r)`} strokeWidth={STROKES.rind} strokeLinejoin="round">
          {layer('rind', (p) => pathData(p.rind[0]))}
        </g>
        <g style={{ fill: PITH, stroke: PITH }} strokeWidth={STROKES.pith} strokeLinejoin="round">
          {layer('pith', (p) => pathData(p.pith[0]))}
        </g>
        <g fill={`url(#${id}f)`}>{layer('flesh', (p) => pathData(p.flesh[0]))}</g>
        <g ref={linesRef} fill="none" style={{ stroke: PITH }} strokeWidth={STROKES.line} strokeLinecap="round" opacity="0">
          {layer('line', () => '')}
        </g>
        <g ref={detailRef}>
          <path d={SEGMENT_PATHS} fill="none" stroke={C.rim} strokeWidth={STROKES.rim} strokeLinejoin="round" />
          <path d={JUICE_PATH} fill={C.juice} opacity={C.juiceOpacity} />
        </g>
      </g>
    </svg>
  );
}
