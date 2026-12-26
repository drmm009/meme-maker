import { create } from 'zustand';
import type { NoteText } from '../ui/Note';

/** The video editor's note (ui/Note): what it says now. */
export const useVideoNote = create<{ note: NoteText | null }>(() => ({ note: null }));

let timer: ReturnType<typeof setTimeout> | undefined;

/** Says a line at the top of the video editor for a moment: something done, `error` why it wasn't, or `hint` what to do
    first (these two a little longer). */
export function sayNote(text: string, kind: 'done' | 'hint' | 'error' = 'done'): void {
  clearTimeout(timer);
  useVideoNote.setState({ note: { text, error: kind === 'error', hint: kind === 'hint' } });
  timer = setTimeout(() => useVideoNote.setState({ note: null }), kind === 'done' ? 2600 : 4500);
}
