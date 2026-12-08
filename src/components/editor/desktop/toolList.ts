import { History, ImagePlus, LayoutTemplate, PenLine, Smile, Sparkles, Sticker, Type } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { EditorMode } from '../editorModes';
import { FACE_SWAP } from '../../../utils/features';

// The desktop rail's tools: what can be added to the meme, each with a panel beside the rail.
export type DeskTool = 'templates' | 'text' | 'photos' | 'stickers' | 'emoji' | 'draw' | 'ai' | 'history';

export interface DeskToolItem { id: DeskTool; label: string; title: string; Icon: LucideIcon }

const DESK_TOOLS: DeskToolItem[] = [
  { id: 'templates', label: 'Templates', title: 'Add a meme template', Icon: LayoutTemplate },
  { id: 'text', label: 'Text', title: 'Add text, meme styles and bubbles', Icon: Type },
  { id: 'photos', label: 'Photos', title: 'Add your own photos and videos', Icon: ImagePlus },
  { id: 'stickers', label: 'Stickers', title: 'Stickers and GIFs', Icon: Sticker },
  { id: 'emoji', label: 'Emoji', title: 'Add an emoji', Icon: Smile },
  { id: 'draw', label: 'Draw', title: 'Brushes, shapes and censor', Icon: PenLine },
  { id: 'ai', label: 'AI', title: FACE_SWAP ? 'AI captions, face swap and background' : 'AI captions and background', Icon: Sparkles },
];
export const HISTORY_TOOL: DeskToolItem = { id: 'history', label: 'History', title: 'History, saved memes and shortcuts', Icon: History };

// A maker keeps to what goes on a card, a sticker or a finished meme.
const MAKER_TOOLS: Partial<Record<EditorMode, DeskTool[]>> = {
  social: ['text', 'photos', 'stickers', 'emoji'],
  ai: ['text', 'photos', 'stickers', 'emoji'],
  faceswap: ['text', 'photos', 'stickers', 'emoji'],
  sticker: ['text', 'stickers', 'emoji'],
};
export const deskToolsOf = (mode: EditorMode): DeskToolItem[] => {
  const only = MAKER_TOOLS[mode];
  return only ? DESK_TOOLS.filter((t) => only.includes(t.id)) : DESK_TOOLS;
};

// The modes always laid out this way on a desktop; the other makers are once their sticker, AI meme or swap is
// made (MemeEditor), after a page of their own.
export const hasDeskLayout = (mode: EditorMode): boolean => mode === 'full' || mode === 'social';

// Where each of the phone's sheets is on a desktop: in a rail tool's panel, or a section of the inspector. The
// ones in neither (Export, Crop) open over the editor.
export const SHEET_PLACE: Record<string, { tool: DeskTool } | { section: string }> = {
  templates: { tool: 'templates' },
  memeStyle: { tool: 'text' },
  socialCard: { tool: 'text' },
  mediaLink: { tool: 'photos' },
  stickers: { tool: 'stickers' },
  gifs: { tool: 'stickers' },
  emoji: { tool: 'emoji' },
  draw: { tool: 'draw' },
  aiCaption: { tool: 'ai' },
  library: { tool: 'history' },
  text: { section: 'text-font' },
  bubble: { section: 'bubble' },
  media: { section: 'media' },
  diecut: { section: 'diecut' },
  filters: { section: 'filters' },
  background: { section: 'background' },
  canvasColor: { section: 'canvas' },
  bands: { section: 'bands' },
  watermark: { section: 'watermark' },
  card: { section: 'card' },
  cardLook: { section: 'card-look' },
  layers: { section: 'layers' },
};
