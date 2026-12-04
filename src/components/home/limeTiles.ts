// The meme templates in Home's hero lime (HeroLime.tsx, LimeWheel.tsx): laid as a mosaic under the lime's
// cut, showing through its rind and wedges, and turning with it. Each is a template from the
// app's catalog, shown by a square crop of its picture round the face. Pure, so tested.
import { MEME_TEMPLATES } from '../../data/templates';
import { R_FLESH, R_RIND } from '../brand/limeGeometry';

export interface LimeTemplate {
  id: string;
  name: string;
  imageUrl: string;
}

export interface LimePick {
  template: LimeTemplate;
  /** The picture's size in pixels. */
  pixels: [number, number];
  /** The square of the picture a tile shows (the face): its center and side, in the picture's pixels. */
  crop: { x: number; y: number; size: number };
}

type Pick = Omit<LimePick, 'template'> & { id: string };

// No picture here carries its caption in the square shown (the catalog's printed captions sit below it).
// The app's own (public/images) take turns with the best known of the catalog's (imgflip), so the mosaic
// mixes both, and still shows faces offline.
const PICKS: Pick[] = [
  { id: 'aura-farming-kid', pixels: [593, 657], crop: { x: 300, y: 250, size: 300 } },
  { id: '112126428', pixels: [1200, 800], crop: { x: 660, y: 190, size: 300 } }, // Distracted Boyfriend
  { id: 'akshay-disguised', pixels: [1024, 955], crop: { x: 460, y: 300, size: 560 } },
  { id: '97984', pixels: [500, 375], crop: { x: 390, y: 260, size: 220 } }, // Disaster Girl
  { id: 'magnus-carlsen-table-slam', pixels: [1024, 419], crop: { x: 740, y: 130, size: 260 } },
  { id: '27813981', pixels: [480, 601], crop: { x: 330, y: 380, size: 180 } }, // Hide the Pain Harold
  { id: 'meri-taraf-mat-dekhiye', pixels: [300, 225], crop: { x: 135, y: 95, size: 150 } },
  { id: '89370399', pixels: [702, 395], crop: { x: 215, y: 190, size: 300 } }, // Roll Safe
  { id: 'akshay-funny-crying', pixels: [1023, 664], crop: { x: 640, y: 310, size: 460 } },
  { id: '188390779', pixels: [680, 438], crop: { x: 470, y: 230, size: 220 } }, // Woman Yelling At Cat
  { id: 'desi-wifi-hairstyle', pixels: [500, 632], crop: { x: 250, y: 410, size: 330 } },
  { id: '129242436', pixels: [482, 361], crop: { x: 200, y: 90, size: 170 } }, // Change My Mind
  { id: 'arjun-kapoor-angry', pixels: [1024, 1018], crop: { x: 545, y: 320, size: 470 } },
  { id: '222403160', pixels: [750, 750], crop: { x: 410, y: 270, size: 280 } }, // Bernie
  { id: 'srk-kaash', pixels: [1024, 515], crop: { x: 540, y: 190, size: 330 } },
  { id: '148909805', pixels: [923, 768], crop: { x: 720, y: 520, size: 380 } }, // Monkey Puppet
  { id: 'james-doakes-staring', pixels: [1024, 890], crop: { x: 500, y: 420, size: 500 } },
  { id: '155067746', pixels: [1893, 1892], crop: { x: 990, y: 1350, size: 900 } }, // Surprised Pikachu
  { id: 'nirlaj-tu-phir-aa-gaya', pixels: [300, 200], crop: { x: 215, y: 92, size: 140 } },
  { id: '80707627', pixels: [720, 709], crop: { x: 330, y: 150, size: 280 } }, // Sad Pablo Escobar
  { id: 'srk-darr-hakla', pixels: [1024, 1024], crop: { x: 290, y: 720, size: 420 } },
  { id: '370867422', pixels: [540, 540], crop: { x: 250, y: 290, size: 420 } }, // Megamind peeking
  { id: 'aap-chahe-to-quit', pixels: [300, 169], crop: { x: 165, y: 74, size: 130 } },
  { id: '101470', pixels: [500, 436], crop: { x: 265, y: 170, size: 270 } }, // Ancient Aliens
  { id: 'akshay-lekin-ye-sala', pixels: [1024, 576], crop: { x: 470, y: 210, size: 420 } },
  { id: '84341851', pixels: [700, 325], crop: { x: 350, y: 170, size: 310 } }, // Evil Kermit
  { id: 'drake-approving', pixels: [600, 400], crop: { x: 340, y: 150, size: 300 } },
  { id: '181913649', pixels: [600, 400], crop: { x: 366, y: 150, size: 280 } }, // Drake Hotline Bling
];

/** The lime's templates, from the catalog; a pick whose template is missing is left out. */
export function limePicks(templates: readonly LimeTemplate[] = MEME_TEMPLATES as LimeTemplate[]): LimePick[] {
  return PICKS.flatMap(({ id, ...pick }) => {
    const template = templates.find((t) => t.id === id);
    return template ? [{ ...pick, template }] : [];
  });
}

// ---- The mosaic under the lime ----

/**
 * The templates lie under the lime's cut as one mosaic: square tiles side by side in rows, filling the
 * slice's round (radius R_RIND, in the slice's units); they turn with it (LimeWheel.tsx).
 */
export const MOSAIC = { size: 16, across: 8 } as const;

export interface LimeTile {
  /** Its center and side, in the slice's units. */
  x: number;
  y: number;
  size: number;
  /** Which pick it shows. */
  pick: number;
}

/**
 * The mosaic's tiles that reach into the slice's round, given `count` picks. Each row starts five picks on
 * from the last, so no tile matches the ones beside, above or below it.
 */
export function mosaicTiles(count: number): LimeTile[] {
  const { size, across } = MOSAIC;
  const tiles: LimeTile[] = [];
  for (let row = 0; row < across; row++) {
    for (let col = 0; col < across; col++) {
      const x = (col - (across - 1) / 2) * size;
      const y = (row - (across - 1) / 2) * size;
      // The tile's nearest point to the center: left out if even that is outside the round.
      const nx = Math.max(Math.abs(x) - size / 2, 0);
      const ny = Math.max(Math.abs(y) - size / 2, 0);
      if (Math.hypot(nx, ny) >= R_RIND) continue;
      tiles.push({ x, y, size, pick: count ? (row * 5 + col) % count : 0 });
    }
  }
  return tiles;
}

// ---- The lime's cut ----

/** Where the rind starts: past the wedges' edge (R_FLESH) by a line as wide as the gaps between them. */
export const RIND_INNER = R_FLESH + 4;

/** How long the lime takes to turn once round, in seconds (heroBento.css turns it). */
export const LIME_TURN_SECONDS = 48;
