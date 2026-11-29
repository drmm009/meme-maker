// Which text clip the video editor's writing mode (VideoTextWriter) is open on, if any.
import { create } from 'zustand';
import { primeKeyboard } from '../editor/panels/textWriterKeyboard';
import { useEditorStore } from '../../store/useVideoEditorStore';

export const useVideoWriter = create<{ writingId: string | null }>(() => ({ writingId: null }));

// Opens the writer on a text clip, and selects it. Called inside the tap, so iOS raises the keyboard.
export function openVideoWriter(id: string): void {
  primeKeyboard();
  useEditorStore.getState().setActiveItem(id);
  useVideoWriter.setState({ writingId: id });
}

export const closeVideoWriter = (): void => useVideoWriter.setState({ writingId: null });
