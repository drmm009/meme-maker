// What the focused makers open on (makers.ts): the Stickers maker's clear square and the AI Meme
// maker before a meme is picked. Their own module, apart from the makers' styles, filters and caption
// guides (stickerMaker.ts, aiMeme.ts, which pass these on), so Home can open a maker without them.

// A template as the AI Meme maker reads it (aiMeme.ts).
export interface AiTemplate {
  id?: string | number;
  defaultCaptions?: unknown[];
  aiPrompt?: unknown;
  aiCategory?: unknown;
  [key: string]: unknown;
}

// The template's square (WhatsApp's sticker size); the editor draws it at 1080px.
export const STICKER_SIZE = 512;

// A fully transparent square PNG (empty when the browser can't draw one, as in tests).
export function clearSquare(size: number): string {
  if (typeof document === 'undefined') return '';
  try {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    return canvas.toDataURL('image/png') || '';
  } catch {
    return '';
  }
}

// The template the Stickers maker opens on: no picture and no captions, a transparent canvas.
export function makeStickerTemplate() {
  const url = clearSquare(STICKER_SIZE);
  return {
    id: `sticker-${Date.now()}`,
    name: 'Sticker',
    imageUrl: url,
    rawImageUrl: url,
    width: STICKER_SIZE,
    height: STICKER_SIZE,
    aspectRatio: '1:1',
    category: 'custom',
    canvasBgColor: 'transparent',
    defaultCaptions: [],
    editorMode: 'sticker' as const,
  };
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
