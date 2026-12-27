import { getCanvasSize } from '../canvas/layout/canvasSize';
import { isStartingText } from './sampleText';
import { aiMemeTemplate } from './makerStarts';
import type { AiTemplate } from './makerStarts';
import type { MemeCaption } from '../../model/memeDocument';
// The AI Meme maker (editor mode 'ai'): it opens on its page (panels/AiMemeStudio.tsx) in the
// canvas's place, where a meme, an idea and a vibe make four AI captions; Generate puts the first on
// the meme and opens the editing page, whose strip (panels/AiStrip.tsx) switches between them and
// styles the caption.

export { aiMemeTemplate, aiBlankTemplate } from './makerStarts';

// What the captions were asked for: the idea, the vibe (AI_MEME_CATEGORIES) and the four captions.
export interface AiAsk {
  prompt: string;
  category: string;
  ideas: string[];
  // Ready-made ones, as the AI couldn't be reached.
  ready?: boolean;
}

// Whether the AI Meme maker has a meme to write on yet.
export const hasAiMeme = (template: { imageUrl?: unknown; aiBlank?: unknown } | null | undefined) =>
  Boolean(template?.imageUrl) && !template?.aiBlank;

// The id the AI caption gets, to find it again when another of the four is picked.
export const AI_CAPTION_PREFIX = 'cap-ai-';

// Where an AI caption's lines go on memes whose parts have their own places, one line per place in
// this order (the same order the AI Worker's notes give, cloudflare/ai-worker/src/templates.ts).
// Matched by picture, as some templates named Drake are a single photo. Each is a rectangle of the
// picture (its centre and size, as fractions of it) that the words are fitted into: black on its
// white parts, white with an edge on a photo.
type Spot = Record<string, unknown> & { x: number; y: number };
interface Place { x: number; y: number; w: number; h: number; ink: 'dark' | 'light'; rotate?: number }
const onWhite = (x: number, y: number, w: number, h: number, rotate?: number): Place => ({ x, y, w, h, ink: 'dark', rotate });
const onPhoto = (x: number, y: number, w: number, h: number): Place => ({ x, y, w, h, ink: 'light' });
const PANELS: { picture: RegExp; size: [number, number]; places: Place[] }[] = [
  // Drake Hotline Bling and Drake Blank, Imgflip's two pictures of it: its white right-hand panels.
  { picture: /imgflip\.com\/(?:30b1gx|1iruch)\./, size: [1200, 1200], places: [onWhite(0.75, 0.25, 0.46, 0.44), onWhite(0.75, 0.75, 0.46, 0.44)] },
  // Two Buttons: each sign's paper, above its red button; then the sweating man.
  { picture: /imgflip\.com\/1g8my4\./, size: [600, 908], places: [onWhite(0.25, 0.145, 0.27, 0.085, -12), onWhite(0.6, 0.1, 0.23, 0.075, -12), onPhoto(0.5, 0.9, 0.86, 0.14)] },
  // Distracted Boyfriend: the woman in red, the boyfriend, the girlfriend.
  { picture: /imgflip\.com\/1ur9b0\./, size: [1200, 800], places: [onPhoto(0.28, 0.75, 0.3, 0.3), onPhoto(0.62, 0.7, 0.2, 0.3), onPhoto(0.85, 0.7, 0.21, 0.3)] },
  // Expanding Brain: the white column on the left, one per brain.
  { picture: /imgflip\.com\/1jwhww\./, size: [857, 1202], places: [0.125, 0.375, 0.625, 0.875].map((y) => onWhite(0.245, y, 0.45, 0.21)) },
  // Gru's Plan: the four boards.
  { picture: /imgflip\.com\/26jxvz\./, size: [700, 449], places: [[0.38, 0.285], [0.88, 0.285], [0.38, 0.8], [0.88, 0.8]].map(([x, y]) => onWhite(x, y, 0.19, 0.33)) },
  // Left Exit 12: straight on, the exit (both on the sign), then the car.
  { picture: /imgflip\.com\/22bdq6\./, size: [804, 767], places: [onPhoto(0.315, 0.235, 0.17, 0.21), onPhoto(0.625, 0.235, 0.2, 0.21), onPhoto(0.5, 0.9, 0.8, 0.16)] },
  // Epic Handshake: the left arm, the right arm, the clasped hands.
  { picture: /imgflip\.com\/28j0te\./, size: [900, 645], places: [onPhoto(0.17, 0.55, 0.3, 0.26), onPhoto(0.82, 0.55, 0.3, 0.26), onPhoto(0.42, 0.1, 0.46, 0.15)] },
  // Mother Ignoring Kid Drowning: the mother, the girl she plays with, the drowning kid, the skeleton.
  { picture: /imgflip\.com\/46hhvr\./, size: [782, 1032], places: [onPhoto(0.84, 0.47, 0.29, 0.1), onPhoto(0.5, 0.12, 0.34, 0.09), onPhoto(0.22, 0.55, 0.38, 0.08), onPhoto(0.5, 0.92, 0.8, 0.12)] },
  // Buff Doge vs. Cheems: each dog's name over it, what it does under it.
  { picture: /imgflip\.com\/43a45p\./, size: [937, 720], places: [onWhite(0.25, 0.065, 0.44, 0.11), onWhite(0.25, 0.86, 0.46, 0.24), onWhite(0.84, 0.13, 0.3, 0.2), onWhite(0.82, 0.86, 0.34, 0.24)] },
  // Running Away Balloon: the person and the balloon, then what holds them back, the person, the balloon.
  { picture: /imgflip\.com\/261o3j\./, size: [761, 1024], places: [onWhite(0.17, 0.4, 0.28, 0.12), onWhite(0.79, 0.18, 0.36, 0.18), onWhite(0.14, 0.8, 0.26, 0.13), onWhite(0.43, 0.84, 0.18, 0.13), onWhite(0.885, 0.67, 0.22, 0.18)] },
  // Trade Offer: under "i receive:" and "you receive:" (Trade Offer is in the picture).
  { picture: /imgflip\.com\/54hjww\./, size: [607, 794], places: [onPhoto(0.22, 0.315, 0.42, 0.17), onPhoto(0.73, 0.315, 0.42, 0.17)] },
  // Anakin Padme: Anakin's plan, Padme's hopeful question, Padme realising (the bottom of panels 1, 2 and 4).
  { picture: /imgflip\.com\/5c7lwq\./, size: [768, 768], places: [onPhoto(0.25, 0.42, 0.47, 0.14), onPhoto(0.75, 0.42, 0.47, 0.14), onPhoto(0.75, 0.92, 0.47, 0.14)] },
  // Woman Yelling At Cat: the white band over each half.
  { picture: /imgflip\.com\/345v97\./, size: [680, 438], places: [onWhite(0.25, 0.11, 0.46, 0.2), onWhite(0.75, 0.11, 0.46, 0.2)] },
  // Bell Curve: by the low end's face, over the middle one's head, by the hooded genius.
  { picture: /imgflip\.com\/8tw3vb\./, size: [675, 499], places: [onWhite(0.14, 0.53, 0.26, 0.2), onWhite(0.5, 0.06, 0.8, 0.1), onWhite(0.86, 0.4, 0.26, 0.2)] },
  // Panik Kalm Panik: the white column on the left.
  { picture: /imgflip\.com\/3qqcim\./, size: [640, 881], places: [0.17, 0.5, 0.83].map((y) => onWhite(0.24, y, 0.44, 0.29)) },
  // Is This A Pigeon: the man, the butterfly, the question along the bottom.
  { picture: /imgflip\.com\/1o00in\./, size: [1587, 1425], places: [onPhoto(0.28, 0.72, 0.42, 0.16), onPhoto(0.82, 0.42, 0.32, 0.2), onPhoto(0.5, 0.93, 0.94, 0.12)] },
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

// How wide a letter is on average, the tallest a line gets as a share of the picture's width, and
// how far apart lines are (canvas/draw/captionFont).
const LETTER = 0.52;
const TALLEST = 0.085;
const LINE = 1.2;
const ON_WHITE = { color: '#000000', stroke: 'transparent', fontFamily: 'Arial, sans-serif' };

const canvasOf = (template: AiTemplate) => getCanvasSize('original', { width: Number(template.width) || undefined, height: Number(template.height) || undefined }, { w: 0, h: 0 });

// The caption that fits `text` into a rectangle of the picture: as large as fills it, in as many
// lines as that takes (autoFit shrinks it from there if the words run wider than this reckons).
function fitSpot({ x, y, w, h, ink, rotate }: { x: number; y: number; w: number; h: number; ink?: string; rotate?: number }, text: string, template: AiTemplate): Spot & { fontSize: number; maxLines: number } {
  const { canvasW, canvasH } = canvasOf(template);
  const boxW = w * canvasW;
  const boxH = h * canvasH;
  const longest = Math.max(1, ...text.split(/\s+/).map((word) => word.length));
  let best = { size: 0, lines: 1 };
  for (let lines = 1; lines <= 6; lines++) {
    // A line rarely fills: words don't break, so each holds a little less than its share.
    const perLine = Math.max(longest, (text.length / lines) * (lines > 1 ? 1.2 : 1), 1);
    const size = Math.min(boxH / (lines * LINE), boxW / (perLine * LETTER), canvasW * TALLEST);
    if (size > best.size) best = { size, lines };
  }
  return {
    x, y, width: w, hasCustomWidth: true, fontSize: Math.max(14, Math.round(best.size)), autoFit: true, maxLines: best.lines,
    ...(ink === 'dark' ? ON_WHITE : {}), ...(rotate ? { rotation: rotate } : {}),
  };
}

// A guide's place: a rectangle to fit the words in, or a caption's own fields.
function guideSpot(box: GuideBox, text: string, template: AiTemplate): Spot {
  const { for: _for, w, h, ink, rotate, ...rest } = box;
  return isNum(w) && isNum(h) ? fitSpot({ x: box.x, y: box.y, w, h, ink, rotate }, text, template) : rest;
}

// Words across the top or the foot of the picture, as on any meme: they grow in from its edge, never off it.
const EDGE = 0.035;
const EDGE_ROOM = { w: 0.92, h: 0.22 };
function edgeSpot(at: 'top' | 'foot', text: string, template: AiTemplate): Spot {
  const spot = fitSpot({ x: 0.5, y: 0, ...EDGE_ROOM }, text, template);
  const half = (spot.maxLines * spot.fontSize * LINE) / canvasOf(template).canvasH / 2;
  return { ...spot, y: Number((at === 'top' ? EDGE + half : 1 - EDGE - half).toFixed(4)) };
}

// A template's own text box, its words fitted: one with a size of its own (`autoFit`) as it is, one
// across the picture's top or foot there, any other round its middle.
const WIDE = 0.7;
const ROW = 0.13;
function slotSpot(slot: Record<string, unknown>, text: string, template: AiTemplate): Spot {
  const { id: _id, text: _text, ...rest } = slot;
  const own = { x: 0.5, y: 0.5, ...rest } as Spot & { width?: number };
  if (own.autoFit) return own;
  const wide = !isNum(own.width) || own.width >= WIDE;
  if (wide && own.y <= 0.2) return { ...own, ...edgeSpot('top', text, template) };
  if (wide && own.y >= 0.75) return { ...own, ...edgeSpot('foot', text, template) };
  return { ...own, ...fitSpot({ x: own.x, y: own.y, w: wide ? EDGE_ROOM.w : (own.width as number), h: ROW }, text, template) };
}

const slotsOf = (template: AiTemplate) => (template.defaultCaptions || []) as Record<string, unknown>[];

// The known meme a template's picture is, if it is one. (The picture shown, not a fallback: one
// single-photo Drake falls back to the two-panel one.)
const panelsOf = (template: AiTemplate) => PANELS.find((p) => p.picture.test(String(template.imageUrl || template.rawImageUrl || '')));

// The places an AI caption's lines take on this meme: its guide's, its known panels, else its own
// text boxes (2 to 9 of them, as Imgflip's templates have), else none. `lines` is what goes in them.
function placesFor(template: AiTemplate, lines: string[] = []): Spot[] {
  const guide = guideOf(template);
  if (guide) return guide.boxes.map((box, i) => guideSpot(box, lines[i] || '', template));
  const panels = panelsOf(template);
  // (The picture's own size, where the template doesn't say.)
  if (panels) return panels.places.map((place, i) => fitSpot(place, lines[i] || '', template.width ? template : { ...template, width: panels.size[0], height: panels.size[1] }));
  const slots = slotsOf(template);
  if (slots.length < 2 || slots.length > MAX_BOXES) return [];
  return slots.map((slot, i) => slotSpot(slot, lines[i] || '', template));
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

// A place big enough for a whole caption, not just a name (a share of the picture).
const ROOMY = 0.09;

// The caption layers an AI caption makes on a meme: a one-line caption across the top; a caption
// of more lines one line per place (extra lines join the last), else its first line at the top
// and the rest at the bottom. A guide's only place takes the whole caption, and a meme's first
// place, if it's roomy, a one-line one. Each line is its own caption (ids `cap-ai-<stamp>-<n>`, in
// order), sized to its place.
export function aiCaptionLayers(template: AiTemplate | null | undefined, text: string, stamp = Date.now()): (Spot & { id: string; text: string })[] {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const meme = template ?? {};
  const whole = lines.join(' ') || text;
  const one = (spot: Spot) => [{ ...spot, id: `${AI_CAPTION_PREFIX}${stamp}`, text: whole }];
  const guide = guideOf(meme);
  if (guide?.boxes.length === 1) return one(guideSpot(guide.boxes[0], whole, meme));
  if (lines.length < 2) {
    const [first] = guide ? guide.boxes : panelsOf(meme)?.places ?? [];
    return one(first && (first.w ?? 0) * (first.h ?? 0) >= ROOMY ? placesFor(meme, [whole])[0] : edgeSpot('top', whole, meme));
  }
  const count = placesFor(meme).length;
  const most = count >= 2 ? count : 2;
  const parts = lines.length > most ? [...lines.slice(0, most - 1), lines.slice(most - 1).join(' ')] : lines;
  const places = count >= 2 ? placesFor(meme, parts) : [edgeSpot('top', parts[0], meme), edgeSpot('foot', parts[1], meme)];
  return parts.map((line, i) => ({ ...places[i], id: `${AI_CAPTION_PREFIX}${stamp}-${i}`, text: line }));
}

/** What a layer's place gave it, for when its words change and it is still where it was put. */
const PLACED = ['x', 'y', 'width', 'fontSize', 'maxLines', 'autoFit', 'hasCustomWidth', 'rotation'] as const;

/** Another caption's words for the layers a caption made (the same number of them): each keeps its look, and its place
    and size as well if they have been changed by hand; else it is fitted to its new words. */
export function reworded(template: AiTemplate | null | undefined, layers: EditorCaption[], text: string): (Partial<MemeCaption> & { text: string })[] | null {
  const next = aiCaptionLayers(template, text);
  if (next.length !== layers.length) return null;
  const put = aiCaptionLayers(template, layers.map((l) => l.text ?? '').join('\n'));
  return next.map((layer, i) => {
    const now = layers[i] as Record<string, unknown>;
    const moved = put.length !== layers.length || (['x', 'y', 'width', 'fontSize'] as const).some((k) => put[i][k] !== undefined && put[i][k] !== now[k]);
    return { text: layer.text, ...(moved ? {} : Object.fromEntries(PLACED.filter((k) => layer[k] !== undefined).map((k) => [k, layer[k]]))) };
  });
}

// A new caption's look before its own (as the editor gives a template's captions).
export const AI_NEW_CAPTION: Partial<MemeCaption> = { fontSize: 50, color: '#ffffff', stroke: '#000000', align: 'center', fontFamily: 'Impact, sans-serif', rotation: 0 };

// A caption on the meme, as far as these read it.
type EditorCaption = Pick<MemeCaption, 'id'> & Partial<MemeCaption>;

// Captions that are part of a layout or card, never filled by an AI caption.
const LAYOUT_FLAGS = ['isHeaderCaption', 'isFooterCaption', 'isBreakingNews', 'isDemotivationalTitle', 'isDemotivationalSubtitle', 'isTweetCard', 'isInstagramCard', 'isWhatsAppCard'];

// Whether an AI caption may take this caption's place: a box nobody has written in yet (still a
// placeholder or the template's own sample text) or an AI caption put there before. Text you
// typed, and a layout's or card's own text, stay.
export function isUnwrittenCaption(c: EditorCaption, template: AiTemplate | null | undefined): boolean {
  if (LAYOUT_FLAGS.some((flag) => (c as Record<string, unknown>)[flag])) return false;
  if (c.id.startsWith(AI_CAPTION_PREFIX)) return true;
  return isStartingText(c.text, template);
}

// The editor's captions with an AI caption on the meme: the boxes nobody has written in give way to
// the caption's lines in the meme's places (aiCaptionLayers), above everything else; the rest stay.
export function fillWithAiCaption<C extends EditorCaption>(captions: C[], template: AiTemplate | null | undefined, text: string, stamp = Date.now()): (C | MemeCaption)[] {
  const kept = captions.filter((c) => !isUnwrittenCaption(c, template));
  const top = Math.max(-1, ...captions.map((c) => (typeof c.zIndex === 'number' ? c.zIndex : -1)));
  return [...kept, ...aiCaptionLayers(template, text, stamp).map((layer, i) => ({ ...AI_NEW_CAPTION, ...layer, zIndex: top + 1 + i }) as MemeCaption)];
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
  ...(ask && { aiPrompt: ask.prompt, aiCategory: ask.category, aiIdeas: ask.ideas, aiReady: Boolean(ask.ready) }),
  defaultCaptions: aiCaptionLayers(template, text),
});

// New: the same meme back on the page, with its idea and vibe, its caption gone.
export const aiRestart = <T extends AiTemplate>(template: T) => {
  const { aiPicked: _picked, aiIdeas: _ideas, aiReady: _ready, ...rest } = template;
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
