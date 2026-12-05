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

// The AI Meme maker on a template, its page starting from `prompt` (Home's idea box) and `category`.
export const aiMemeTemplate = <T extends AiTemplate>(template: T, prompt = '', category = 'all') => ({
  ...template,
  editorMode: 'ai' as const,
  aiPrompt: prompt,
  aiCategory: category,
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

// Where an AI caption's two lines go (a setup and punchline, or Drake's no and yes), on memes whose
// two halves have their own places: Drake's white panels on the right; Two Buttons' signs. Matched
// by picture, as some templates named Drake are a single photo.
type Spot = Record<string, unknown> & { x: number; y: number };
const ON_WHITE = { color: '#000000', stroke: 'transparent', fontFamily: 'Arial, sans-serif', autoFit: true };
const PANELS: { picture: RegExp; spots: [Spot, Spot] }[] = [
  {
    // Drake Hotline Bling and Drake Blank, Imgflip's two pictures of it.
    picture: /imgflip\.com\/(?:30b1gx|1iruch)\./,
    spots: [
      { x: 0.75, y: 0.25, width: 0.44, hasCustomWidth: true, fontSize: 64, maxLines: 6, ...ON_WHITE },
      { x: 0.75, y: 0.75, width: 0.44, hasCustomWidth: true, fontSize: 64, maxLines: 6, ...ON_WHITE },
    ],
  },
  {
    picture: /imgflip\.com\/1g8my4\./,
    spots: [
      // On each sign's paper, above its red button.
      { x: 0.25, y: 0.15, width: 0.26, hasCustomWidth: true, rotation: -12, fontSize: 26, maxLines: 3, ...ON_WHITE },
      { x: 0.6, y: 0.1, width: 0.22, hasCustomWidth: true, rotation: -12, fontSize: 24, maxLines: 3, ...ON_WHITE },
    ],
  },
];
// MemeLime's own formats made of two halves: their first two captions are the places.
const PAIR_FORMATS = new Set(['format-expectation-reality', 'format-tough-choice']);

// The two places a two-line caption takes on this meme: its panels if it has them, else the top
// and bottom of the picture (the classic meme, also right for memes of two stacked panels).
function pairSpots(template: AiTemplate): [Spot, Spot] {
  // The picture shown, not a fallback: one single-photo Drake falls back to the two-panel one.
  const picture = String(template.imageUrl || template.rawImageUrl || '');
  const panels = PANELS.find((p) => p.picture.test(picture));
  if (panels) return panels.spots;
  const slots = (template.defaultCaptions || []) as Record<string, unknown>[];
  if (PAIR_FORMATS.has(String(template.id)) && slots.length >= 2) {
    const spot = ({ id: _id, text: _text, ...rest }: Record<string, unknown>) => rest as Spot;
    return [spot(slots[0]), spot(slots[1])];
  }
  return [
    { x: 0.5, y: 0.12, fontSize: 46 },
    { x: 0.5, y: 0.88, fontSize: 46 },
  ];
}

// The caption layers an AI caption makes on a meme: one across the top, or a two-line caption's
// lines in the meme's two places, each its own caption (ids `cap-ai-<stamp>-<n>`, in order).
export function aiCaptionLayers(template: AiTemplate | null | undefined, text: string, stamp = Date.now()): (Spot & { id: string; text: string })[] {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2 || !template) return [{ id: `${AI_CAPTION_PREFIX}${stamp}`, text: lines.join(' ') || text, x: 0.5, y: 0.12, fontSize: 46 }];
  const spots = pairSpots(template);
  return [lines[0], lines.slice(1).join(' ')].map((line, i) => ({ ...spots[i], id: `${AI_CAPTION_PREFIX}${stamp}-${i}`, text: line }));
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
