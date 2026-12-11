import { getCanvasSize } from '../canvas/layout/canvasLayout';
import { clearSquare } from './stickerMaker';
// The AI Meme maker (editor mode 'ai'): it opens on its page (panels/AiMemeStudio.tsx) in the
// canvas's place, where a meme, an idea and a vibe make four AI captions; Generate puts the first on
// the meme and opens the editing page, whose strip (panels/AiStrip.tsx) switches between them and
// styles the caption.

interface AiTemplate {
  id?: string | number;
  defaultCaptions?: unknown[];
  aiPrompt?: unknown;
  aiCategory?: unknown;
  [key: string]: unknown;
}

// What the captions were asked for: the idea, the vibe (AI_MEME_CATEGORIES) and the four captions.
export interface AiAsk {
  prompt: string;
  category: string;
  ideas: string[];
}

// The AI Meme maker on a template, its page starting from `prompt` (Home's idea box) and `category`;
// with `go`, it writes the captions straight away (Generate was pressed before this meme was picked).
export const aiMemeTemplate = <T extends AiTemplate>(template: T, prompt = '', category = 'all', go = false) => ({
  ...template,
  editorMode: 'ai' as const,
  aiPrompt: prompt,
  aiCategory: category,
  aiGo: go,
});

// The AI Meme maker before a meme is picked: a clear square to stand in for the canvas
// (`aiBlank`), the page showing Pick a meme until one is chosen from Templates or uploaded.
export const aiBlankTemplate = (prompt = '', category = 'all') => {
  const url = clearSquare(512);
  return aiMemeTemplate({
    id: `ai-blank-${Date.now()}`,
    name: '',
    imageUrl: url,
    rawImageUrl: url,
    width: 512,
    height: 512,
    category: 'custom',
    defaultCaptions: [],
    aiBlank: true,
  }, prompt, category);
};

// Whether the AI Meme maker has a meme to write on yet.
export const hasAiMeme = (template: { imageUrl?: unknown; aiBlank?: unknown } | null | undefined) =>
  Boolean(template?.imageUrl) && !template?.aiBlank;

// The id the AI caption gets, to find it again when another of the four is picked.
export const AI_CAPTION_PREFIX = 'cap-ai-';

// Where an AI caption's lines go on memes whose parts have their own places, one line per place in
// this order (the same order the AI Worker's notes give, cloudflare/ai-worker/src/templates.ts).
// Matched by picture, as some templates named Drake are a single photo.
type Spot = Record<string, unknown> & { x: number; y: number };
const ON_WHITE = { color: '#000000', stroke: 'transparent', fontFamily: 'Arial, sans-serif', autoFit: true };
// White meme text on a photo, shrinking to fit its place.
const ON_PHOTO = { autoFit: true, maxLines: 3 };
const at = (x: number, y: number, width: number, look: Record<string, unknown>): Spot => ({ x, y, width, hasCustomWidth: true, ...look });
const PANELS: { picture: RegExp; spots: Spot[] }[] = [
  // Drake Hotline Bling and Drake Blank, Imgflip's two pictures of it: its white right-hand panels.
  { picture: /imgflip\.com\/(?:30b1gx|1iruch)\./, spots: [at(0.75, 0.25, 0.44, { fontSize: 64, maxLines: 6, ...ON_WHITE }), at(0.75, 0.75, 0.44, { fontSize: 64, maxLines: 6, ...ON_WHITE })] },
  // Two Buttons: each sign's paper, above its red button; then the sweating man.
  {
    picture: /imgflip\.com\/1g8my4\./,
    spots: [
      at(0.25, 0.15, 0.26, { rotation: -12, fontSize: 26, maxLines: 3, ...ON_WHITE }),
      at(0.6, 0.1, 0.22, { rotation: -12, fontSize: 24, maxLines: 3, ...ON_WHITE }),
      at(0.5, 0.9, 0.8, { fontSize: 40, ...ON_PHOTO }),
    ],
  },
  // Distracted Boyfriend: the woman in red, the boyfriend, the girlfriend.
  { picture: /imgflip\.com\/1ur9b0\./, spots: [at(0.28, 0.75, 0.3, { fontSize: 52, ...ON_PHOTO }), at(0.62, 0.7, 0.2, { fontSize: 48, ...ON_PHOTO }), at(0.85, 0.7, 0.2, { fontSize: 48, ...ON_PHOTO })] },
  // Expanding Brain: the white column on the left, one per brain.
  { picture: /imgflip\.com\/1jwhww\./, spots: [0.125, 0.375, 0.625, 0.875].map((y) => at(0.245, y, 0.45, { fontSize: 48, maxLines: 6, ...ON_WHITE })) },
  // Gru's Plan: the four boards.
  { picture: /imgflip\.com\/26jxvz\./, spots: [[0.375, 0.27], [0.88, 0.27], [0.375, 0.79], [0.88, 0.79]].map(([x, y]) => at(x, y, 0.19, { fontSize: 26, maxLines: 7, ...ON_WHITE })) },
  // Left Exit 12: straight on, the exit (both on the sign), then the car.
  { picture: /imgflip\.com\/22bdq6\./, spots: [at(0.33, 0.24, 0.2, { fontSize: 40, ...ON_PHOTO }), at(0.62, 0.24, 0.2, { fontSize: 40, ...ON_PHOTO }), at(0.5, 0.86, 0.7, { fontSize: 44, ...ON_PHOTO })] },
  // Epic Handshake: the left arm, the right arm, the clasped hands.
  { picture: /imgflip\.com\/28j0te\./, spots: [at(0.17, 0.55, 0.3, { fontSize: 48, ...ON_PHOTO }), at(0.82, 0.55, 0.3, { fontSize: 48, ...ON_PHOTO }), at(0.42, 0.1, 0.4, { fontSize: 48, ...ON_PHOTO })] },
  // Mother Ignoring Kid Drowning: the mother, the girl she plays with, the drowning kid, the skeleton.
  { picture: /imgflip\.com\/46hhvr\./, spots: [at(0.84, 0.47, 0.28, { fontSize: 40, ...ON_PHOTO }), at(0.5, 0.2, 0.26, { fontSize: 40, ...ON_PHOTO }), at(0.22, 0.55, 0.36, { fontSize: 40, ...ON_PHOTO }), at(0.5, 0.92, 0.6, { fontSize: 44, ...ON_PHOTO })] },
  // Buff Doge vs. Cheems: each dog's name over it, what it does under it.
  {
    picture: /imgflip\.com\/43a45p\./,
    spots: [
      at(0.25, 0.07, 0.44, { fontSize: 44, maxLines: 2, ...ON_WHITE }),
      at(0.25, 0.86, 0.46, { fontSize: 40, maxLines: 4, ...ON_WHITE }),
      at(0.84, 0.13, 0.3, { fontSize: 44, maxLines: 3, ...ON_WHITE }),
      at(0.82, 0.86, 0.34, { fontSize: 40, maxLines: 4, ...ON_WHITE }),
    ],
  },
  // Running Away Balloon: the person and the balloon, then what holds them back, the person, the balloon.
  {
    picture: /imgflip\.com\/261o3j\./,
    spots: [
      at(0.17, 0.4, 0.28, { fontSize: 36, ...ON_WHITE, maxLines: 3 }),
      at(0.78, 0.2, 0.36, { fontSize: 40, ...ON_WHITE, maxLines: 4 }),
      at(0.14, 0.8, 0.26, { fontSize: 36, ...ON_WHITE, maxLines: 3 }),
      at(0.43, 0.84, 0.18, { fontSize: 32, ...ON_WHITE, maxLines: 4 }),
      at(0.88, 0.67, 0.22, { fontSize: 36, ...ON_WHITE, maxLines: 4 }),
    ],
  },
  // Trade Offer: under "i receive:" and "you receive:" (Trade Offer is in the picture).
  { picture: /imgflip\.com\/54hjww\./, spots: [at(0.22, 0.3, 0.42, { fontSize: 60, ...ON_PHOTO }), at(0.73, 0.3, 0.42, { fontSize: 60, ...ON_PHOTO })] },
  // Anakin Padme: Anakin's plan, Padme's hopeful question, Padme realising (the bottom of panels 1, 2 and 4).
  { picture: /imgflip\.com\/5c7lwq\./, spots: [at(0.25, 0.42, 0.46, { fontSize: 56, ...ON_PHOTO }), at(0.75, 0.42, 0.46, { fontSize: 56, ...ON_PHOTO }), at(0.75, 0.92, 0.46, { fontSize: 56, ...ON_PHOTO })] },
  // Woman Yelling At Cat: the white band over each half.
  { picture: /imgflip\.com\/345v97\./, spots: [at(0.25, 0.11, 0.46, { fontSize: 40, maxLines: 3, ...ON_WHITE }), at(0.75, 0.11, 0.46, { fontSize: 40, maxLines: 3, ...ON_WHITE })] },
  // Bell Curve: by the low end's face, over the middle one's head, by the hooded genius.
  { picture: /imgflip\.com\/8tw3vb\./, spots: [at(0.14, 0.53, 0.26, { fontSize: 32, maxLines: 4, ...ON_WHITE }), at(0.5, 0.06, 0.72, { fontSize: 32, maxLines: 2, ...ON_WHITE }), at(0.86, 0.4, 0.26, { fontSize: 32, maxLines: 4, ...ON_WHITE })] },
  // Panik Kalm Panik: the white column on the left.
  { picture: /imgflip\.com\/3qqcim\./, spots: [0.17, 0.5, 0.83].map((y) => at(0.24, y, 0.44, { fontSize: 40, maxLines: 6, ...ON_WHITE })) },
  // Is This A Pigeon: the man, the butterfly, the question along the bottom.
  { picture: /imgflip\.com\/1o00in\./, spots: [at(0.28, 0.72, 0.4, { fontSize: 64, ...ON_PHOTO }), at(0.82, 0.42, 0.3, { fontSize: 64, ...ON_PHOTO }), at(0.5, 0.93, 0.9, { fontSize: 64, ...ON_PHOTO })] },
];
// Most text boxes the AI is asked to fill one by one (the Worker's MAX_BOXES).
const MAX_BOXES = 9;
// The placeholder text of a template's blank boxes, which says nothing about what goes there.
const PLACEHOLDER = /^(?:top text|bottom text|text \d+|add text)$/i;

// What the template itself says about its joke (`aiGuide`, in a catalog template's options in the
// database): what the meme is about and, one per line of a caption, what each place is for and where
// it is. A place is a rectangle of the picture (its centre and size as fractions of it, and whether
// its words are dark or light) or a caption's own fields (one that has a fontSize).
interface GuideBox { for: string; x: number; y: number; w?: number; h?: number; ink?: string; rotate?: number; [key: string]: unknown }

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function guideOf(template: AiTemplate): { about: string; boxes: GuideBox[] } | null {
  const guide = template.aiGuide as { about?: unknown; boxes?: unknown } | null | undefined;
  if (!guide || typeof guide !== 'object' || !Array.isArray(guide.boxes)) return null;
  const boxes = (guide.boxes as (GuideBox | null)[]).filter((b): b is GuideBox =>
    Boolean(b) && typeof b?.for === 'string' && isNum(b.x) && isNum(b.y) && (isNum(b.fontSize) || (isNum(b.w) && isNum(b.h))));
  if (!boxes.length || boxes.length > MAX_BOXES) return null;
  return { about: typeof guide.about === 'string' ? guide.about : '', boxes };
}

// How wide a letter is on average, and the tallest a line gets, as a share of the picture's width.
const LETTER = 0.52;
const TALLEST = 0.085;

// The caption that fits `text` into a guide's place: as large as fills its rectangle, in as many
// lines as that takes (autoFit shrinks it from there if the words run wider than this reckons).
function guideSpot(box: GuideBox, text: string, template: AiTemplate): Spot {
  const { for: _for, w, h, ink, rotate, ...rest } = box;
  if (!isNum(w) || !isNum(h)) return rest;
  const { canvasW, canvasH } = getCanvasSize('original', { width: Number(template.width) || undefined, height: Number(template.height) || undefined }, { w: 0, h: 0 });
  const boxW = w * canvasW;
  const boxH = h * canvasH;
  const longest = Math.max(1, ...text.split(/\s+/).map((word) => word.length));
  let best = { size: 0, lines: 1 };
  for (let lines = 1; lines <= 6; lines++) {
    // A line rarely fills: words don't break, so each holds a little less than its share.
    const perLine = Math.max(longest, (text.length / lines) * (lines > 1 ? 1.2 : 1), 1);
    const size = Math.min(boxH / (lines * 1.2), boxW / (perLine * LETTER), canvasW * TALLEST);
    if (size > best.size) best = { size, lines };
  }
  return {
    x: box.x, y: box.y, width: w, hasCustomWidth: true, fontSize: Math.max(14, Math.round(best.size)),
    ...(ink === 'dark' ? ON_WHITE : { autoFit: true }), maxLines: best.lines, ...(rotate ? { rotation: rotate } : {}),
  };
}

const slotsOf = (template: AiTemplate) => (template.defaultCaptions || []) as Record<string, unknown>[];

// The places an AI caption's lines take on this meme: its guide's, its known panels, else its own
// text boxes (2 to 9 of them, as Imgflip's templates have), else none. `lines` is what goes in them.
function placesFor(template: AiTemplate, lines: string[] = []): Spot[] {
  const guide = guideOf(template);
  if (guide) return guide.boxes.map((box, i) => guideSpot(box, lines[i] || '', template));
  // The picture shown, not a fallback: one single-photo Drake falls back to the two-panel one.
  const picture = String(template.imageUrl || template.rawImageUrl || '');
  const panels = PANELS.find((p) => p.picture.test(picture));
  if (panels) return panels.spots;
  const slots = slotsOf(template);
  if (slots.length < 2 || slots.length > MAX_BOXES) return [];
  return slots.map(({ id: _id, text: _text, ...rest }) => ({ x: 0.5, y: 0.5, ...rest }) as Spot);
}

// The meme's text boxes for the AI (`boxes` in its request): what each of its guide's places is for;
// without a guide, one per place, each its sample text or '' where the box is blank; none for a meme
// of one box.
export function aiCaptionBoxes(template: AiTemplate | null | undefined): string[] {
  if (!template) return [];
  const guide = guideOf(template);
  if (guide) return guide.boxes.map((box) => box.for);
  const places = placesFor(template);
  if (places.length < 2) return [];
  const slots = slotsOf(template);
  return places.map((_, i) => {
    const sample = String(slots[i]?.text ?? '').trim();
    return sample && !PLACEHOLDER.test(sample) && slots.length === places.length ? sample : '';
  });
}

// What the meme's joke is, for the AI (`about` in its request); '' without a guide, when `boxes` is
// sample text rather than what each box is for.
export const aiCaptionAbout = (template: AiTemplate | null | undefined): string => (template && guideOf(template)?.about) || '';

// A guide's place big enough for a whole caption, not just a name (a share of the picture).
const ROOMY = 0.1;

// The caption layers an AI caption makes on a meme: a one-line caption across the top; a caption
// of more lines one line per place (extra lines join the last), else its first line at the top
// and the rest at the bottom. A guide's only place takes the whole caption, and its first, if it's
// roomy, a one-line one. Each line is its own caption (ids `cap-ai-<stamp>-<n>`, in order).
export function aiCaptionLayers(template: AiTemplate | null | undefined, text: string, stamp = Date.now()): (Spot & { id: string; text: string })[] {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const guide = template && guideOf(template);
  const first = guide?.boxes[0];
  if (template && first && (guide.boxes.length === 1 || (lines.length < 2 && (first.w ?? 0) * (first.h ?? 0) >= ROOMY))) {
    const whole = lines.join(' ') || text;
    return [{ ...guideSpot(first, whole, template), id: `${AI_CAPTION_PREFIX}${stamp}`, text: whole }];
  }
  if (lines.length < 2 || !template) return [{ id: `${AI_CAPTION_PREFIX}${stamp}`, text: lines.join(' ') || text, x: 0.5, y: 0.12, fontSize: 46 }];
  const count = placesFor(template).length;
  const most = count >= 2 ? count : 2;
  const parts = lines.length > most ? [...lines.slice(0, most - 1), lines.slice(most - 1).join(' ')] : lines;
  const places = count >= 2 ? placesFor(template, parts) : [{ x: 0.5, y: 0.12, fontSize: 46 }, { x: 0.5, y: 0.88, fontSize: 46 }];
  return parts.map((line, i) => ({ ...places[i], id: `${AI_CAPTION_PREFIX}${stamp}-${i}`, text: line }));
}

// A new caption's look before its own (as the editor gives a template's captions).
export const AI_NEW_CAPTION = { fontSize: 50, color: '#ffffff', stroke: '#000000', align: 'center', fontFamily: 'Impact, sans-serif', rotation: 0 };

interface EditorCaption { id: string; text?: string; zIndex?: number; [key: string]: unknown }

// Text a box starts with that says nothing yet (the editor's and layouts' placeholders).
const STARTING_TEXT = /^(?:top text|bottom text|text \d+|add text|your text|goes here|your headline here|edit me|new text)$/i;
// Captions that are part of a layout or card, never filled by an AI caption.
const LAYOUT_FLAGS = ['isHeaderCaption', 'isFooterCaption', 'isBreakingNews', 'isDemotivationalTitle', 'isDemotivationalSubtitle', 'isTweetCard', 'isInstagramCard', 'isWhatsAppCard'];

// Whether an AI caption may take this caption's place: a box nobody has written in yet (still a
// placeholder or the template's own sample text) or an AI caption put there before. Text you
// typed, and a layout's or card's own text, stay.
export function isUnwrittenCaption(c: EditorCaption, template: AiTemplate | null | undefined): boolean {
  if (LAYOUT_FLAGS.some((flag) => c[flag])) return false;
  if (c.id.startsWith(AI_CAPTION_PREFIX)) return true;
  const text = String(c.text ?? '').trim();
  if (!text || STARTING_TEXT.test(text)) return true;
  return slotsOf(template || {}).some((slot) => String(slot.text ?? '').trim() === text);
}

// The editor's captions with an AI caption on the meme: the boxes nobody has written in give way to
// the caption's lines in the meme's places (aiCaptionLayers), above everything else; the rest stay.
export function fillWithAiCaption<C extends EditorCaption>(captions: C[], template: AiTemplate | null | undefined, text: string, stamp = Date.now()): (C | EditorCaption)[] {
  const kept = captions.filter((c) => !isUnwrittenCaption(c, template));
  const top = Math.max(-1, ...captions.map((c) => (typeof c.zIndex === 'number' ? c.zIndex : -1)));
  return [...kept, ...aiCaptionLayers(template, text, stamp).map((layer, i) => ({ ...AI_NEW_CAPTION, ...layer, zIndex: top + 1 + i }))];
}

// The AI caption's text as one, from its layers: their lines in order.
export const aiCaptionText = (layers: { text: string }[]) => layers.map((c) => c.text).join('\n');

// The meme a generated caption makes: the template with just that caption (across the top, or its
// two lines in their places), the page done with (`aiPicked`, which a restored draft keeps too)
// and the ask kept for the strip.
export const aiCaptionedTemplate = <T extends AiTemplate>(template: T, text: string, ask?: AiAsk) => ({
  ...template,
  editorMode: 'ai' as const,
  aiPicked: true,
  aiGo: false,
  ...(ask && { aiPrompt: ask.prompt, aiCategory: ask.category, aiIdeas: ask.ideas }),
  defaultCaptions: aiCaptionLayers(template, text),
});

// New: the same meme back on the page, with its idea and vibe, its caption gone.
export const aiRestart = <T extends AiTemplate>(template: T) => {
  const { aiPicked: _picked, aiIdeas: _ideas, ...rest } = template;
  return aiMemeTemplate({ ...rest, defaultCaptions: [] }, String(template.aiPrompt || ''), String(template.aiCategory || 'all'));
};

// The page shows while the maker hasn't made its meme yet.
export const opensOnPrompt = (template: { editorMode?: unknown; aiPicked?: unknown } | null | undefined) =>
  template?.editorMode === 'ai' && !template.aiPicked;

// Looks the AI caption can take on its editing page (AiStrip's Style), each a set of caption fields
// that replaces the last look's.
export const AI_CAPTION_STYLES = [
  { id: 'classic', label: 'Classic', look: { fontFamily: 'Impact, sans-serif', color: '#ffffff', stroke: '#000000', bgColor: 'transparent', shadowSize: 0 } },
  { id: 'modern', label: 'Modern', look: { fontFamily: 'Montserrat, sans-serif', color: '#ffffff', stroke: 'transparent', bgColor: 'transparent', shadowSize: 14, shadowColor: 'rgba(0,0,0,0.85)' } },
  { id: 'label', label: 'Label', look: { fontFamily: 'Arial, sans-serif', color: '#000000', stroke: 'transparent', bgColor: '#ffffff', bgStyle: 'box', shadowSize: 0 } },
  { id: 'comic', label: 'Comic', look: { fontFamily: 'Bangers, Impact, sans-serif', color: '#ffd400', stroke: '#000000', bgColor: 'transparent', shadowSize: 0 } },
] as const;

// The style a caption has (by its font and colour), or null once those are changed by hand.
export const aiCaptionStyleOf = (cap: { fontFamily?: unknown; color?: unknown }) =>
  AI_CAPTION_STYLES.find((s) => s.look.fontFamily === cap.fontFamily && s.look.color === cap.color)?.id ?? null;

// Where an AI meme stands (the AI Meme top bar's steps): 0 with no picture, 1 with a meme to write
// on, 2 once Generate has made it.
export const aiStep = (t: { imageUrl?: unknown; aiPicked?: unknown } | null): 0 | 1 | 2 => (t?.aiPicked ? 2 : t?.imageUrl ? 1 : 0);
