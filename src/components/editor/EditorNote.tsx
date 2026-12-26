import Note from '../ui/Note';
import { useEditorUiStore } from './store/useEditorUiStore';

/** The image editor's note (note.ts), above an open sheet too: what didn't work there is said there. */
export default function EditorNote() {
  return <Note note={useEditorUiStore((s) => s.pasteToast)} />;
}
