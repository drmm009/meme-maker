import type { MemeCaption } from '../../model/memeDocument';

// The words a new text or a blank layout starts with.
const STARTING_TEXT = /^(?:top text|bottom text|text \d+|add text|your text|goes here|your headline here|edit me|new text)$/i;
// Two more only the editor puts there: a start card's Text, and a meme style's (memeStyles).
const PROMPTS = /^(?:text|write your caption here)$/i;

/** Whether a text on the meme is still only the editor's own, asking for words ("TEXT 1", "Write your caption here"): it is
    there while the meme is made and left out of the finished picture. (A social card's words are its own.) */
export function isPlaceholder(c: Partial<MemeCaption>): boolean {
  const text = String(c.text ?? '').trim();
  return (STARTING_TEXT.test(text) || PROMPTS.test(text)) && !(c.isTweetCard || c.isInstagramCard || c.isWhatsAppCard);
}

interface Sampled { defaultCaptions?: unknown[] | null }

/** Whether nobody has written these words: they are the editor's own to start with, or the template's sample. */
export function isStartingText(words: string | null | undefined, template: Sampled | null | undefined): boolean {
  const text = String(words ?? '').trim();
  return !text || STARTING_TEXT.test(text) || (template?.defaultCaptions || []).some((c) => String((c as { text?: string } | null)?.text ?? '').trim() === text);
}

/** The same, and the words that only ask for some: there to be typed over (panels/TextWriter). */
export const isSampleText = (words: string | null | undefined, template: Sampled | null | undefined): boolean =>
  PROMPTS.test(String(words ?? '').trim()) || isStartingText(words, template);
