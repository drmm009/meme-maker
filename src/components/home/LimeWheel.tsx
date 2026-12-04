// The lime in Home's hero (HeroLime.tsx): the logo's slice cut out like a stencil over meme templates laid
// as a mosaic (limeTiles.ts), the templates showing through its thin rind and its eight wedges
// (brand/limeGeometry.ts's rounded segments), and its lines (the line inside the rind and the gaps between
// the wedges) in the banner's own color. The whole of it turns slowly round as one, templates and all
// (heroBento.css). Decorative: the stage hides it from screen readers.
import { useId } from 'react';
import { pathData, R_RIND, SEGMENTS, segmentOutline } from '../brand/limeGeometry';
import { mosaicTiles, RIND_INNER } from './limeTiles';
import type { LimePick, LimeTile } from './limeTiles';

const circle = (r: number) => `M${r} 0A${r} ${r} 0 1 0 ${-r} 0A${r} ${r} 0 1 0 ${r} 0Z`;

/**
 * The stencil's lines: the round inside the rind with the wedges cut out of it (even-odd), leaving the
 * line round them and the gaps between them.
 */
const LINES_PATH =
  circle(RIND_INNER) +
  Array.from({ length: SEGMENTS }, (_, s) => pathData(segmentOutline(s))).join('');

function Tile({ tile, pick }: { tile: LimeTile; pick: LimePick }) {
  const { size } = tile;
  const { crop, pixels } = pick;
  return (
    // The picture's square round the face, filling the tile.
    <svg
      x={tile.x - size / 2}
      y={tile.y - size / 2}
      width={size}
      height={size}
      viewBox={`${crop.x - crop.size / 2} ${crop.y - crop.size / 2} ${crop.size} ${crop.size}`}
    >
      <image href={pick.template.imageUrl} width={pixels[0]} height={pixels[1]} />
    </svg>
  );
}

export default function LimeWheel({ picks }: { picks: readonly LimePick[] }) {
  const id = `hl${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg className="hl-lime" viewBox="-66 -66 132 132" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={`${id}-round`}>
          <circle r={R_RIND} />
        </clipPath>
      </defs>
      {/* The templates, set in the slice: the whole svg turns (heroBento.css), they and the cut together. */}
      <g className="hl-mosaic" clipPath={`url(#${id}-round)`}>
        {picks.length > 0 && mosaicTiles(picks.length).map((tile, k) => <Tile key={k} tile={tile} pick={picks[tile.pick]} />)}
      </g>
      <path className="hl-lines" d={LINES_PATH} fillRule="evenodd" />
    </svg>
  );
}
