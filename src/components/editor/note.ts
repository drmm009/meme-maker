import type { EditorUiStore } from './store/useEditorUiStore';

const timers = new WeakMap<object, ReturnType<typeof setTimeout>>();

/** A line at the top of the editor for a moment (EditorNote): what just happened, or (`error`) why something didn't, a
    little longer. */
export function showNote(ui: EditorUiStore, text: string, error = false): void {
  clearNote(ui);
  ui.getState().setPasteToast({ text, error });
  timers.set(ui, setTimeout(() => clearNote(ui), error ? 4500 : 2600));
}

/** Takes it away, once what it says is no longer so. */
export function clearNote(ui: EditorUiStore): void {
  clearTimeout(timers.get(ui));
  if (ui.getState().pasteToast) ui.getState().setPasteToast(false);
}
