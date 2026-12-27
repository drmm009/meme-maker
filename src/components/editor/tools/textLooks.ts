import type { MemeCaption } from '../../../model/memeDocument';
import { AI_CAPTION_STYLES } from '../aiMeme';

export interface TextLook {
  id: string;
  label: string;
  look: Partial<MemeCaption>;
}

/** Ready-made looks new text can be added in, at one tap (the Text tab's row, the desktop's Text panel): the AI
    caption's four, then a few more. Drawn small by toolArt.css (`.ta-look--<id>`). */
export const TEXT_LOOKS: TextLook[] = [
  ...AI_CAPTION_STYLES.map((s) => ({ id: s.id, label: s.label, look: s.look as Partial<MemeCaption> })),
  { id: 'subtitle', label: 'Subtitle', look: { fontFamily: 'Arial, sans-serif', color: '#ffe14d', stroke: '#000000', bgColor: 'transparent', shadowSize: 0 } },
  { id: 'neon', label: 'Neon', look: { fontFamily: 'Montserrat, sans-serif', color: '#ffffff', stroke: 'transparent', bgColor: 'transparent', effect: 'glow', shadowSize: 0 } },
  { id: 'marker', label: 'Marker', look: { fontFamily: '"Permanent Marker", "Comic Sans MS", cursive', color: '#ffffff', stroke: '#000000', bgColor: 'transparent', shadowSize: 0 } },
  { id: 'typed', label: 'Typed', look: { fontFamily: '"Courier New", monospace', color: '#ffffff', stroke: 'transparent', bgColor: '#000000', bgStyle: 'box', shadowSize: 0 } },
];
