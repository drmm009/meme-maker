// The image editor's modes: the full editor, or one focused maker (stickers, AI memes, face swap,
// social cards) on the same canvas, stores and export with only that job's tools. A template asks
// for one with `editorMode`; "Full editor" in the top bar switches to 'full' on the same meme.

import type { MakerId } from '../makers/MakerArt';

export type EditorMode = 'full' | 'sticker' | 'ai' | 'faceswap' | 'social';
// 'swap' is the Face Swap maker's own tab (FaceSwapStrip) and 'pro' its Move to editor (the full editor), 'card' the
// Social Card maker's (CardStrip), 'ai' the AI Meme maker's (AiStrip), 'sticker' the Stickers maker's (StickerStrip).
export type DockTab = 'draw' | 'media' | 'text' | 'fx' | 'canvas' | 'swap' | 'card' | 'ai' | 'sticker' | 'pro';

export interface EditorModeConfig {
  // The top bar's title.
  title: string;
  // The dock's tabs, in order.
  dock: DockTab[];
  // The tab whose tool strip shows on arrival.
  startTab: DockTab | null;
  // Whose colours it is in (makers/makerColours.css, `data-maker`).
  maker: MakerId;
}

export const EDITOR_MODES: Record<EditorMode, EditorModeConfig> = {
  full: { title: 'Meme Editor', dock: ['draw', 'media', 'text', 'fx', 'canvas'], startTab: 'text', maker: 'image' },
  // The Stickers and AI Meme makers' editing screens have their own tools for a dock (StickerStrip, AiStrip). Every
  // maker's Export is in its header (MemeEditor).
  sticker: { title: 'Stickers', dock: [], startTab: 'sticker', maker: 'stickers' },
  ai: { title: 'AI Meme', dock: [], startTab: 'ai', maker: 'ai' },
  faceswap: { title: 'Face Swap', dock: ['swap', 'pro'], startTab: 'swap', maker: 'faceswap' },
  social: { title: 'Social Card', dock: ['card', 'text', 'media', 'canvas'], startTab: 'card', maker: 'image' },
};

const isEditorMode = (value: unknown): value is EditorMode => typeof value === 'string' && Object.hasOwn(EDITOR_MODES, value);

// The mode a template asks for; the full editor when it asks for none (or one this app doesn't know).
export const editorModeOf = (template: { editorMode?: unknown } | null | undefined): EditorMode =>
  isEditorMode(template?.editorMode) ? template.editorMode : 'full';
