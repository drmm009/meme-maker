import { describe, it, expect, vi, afterEach } from 'vitest';
import { clearNote, showNote } from './note';
import { createEditorUiStore } from './store/useEditorUiStore';

afterEach(() => vi.useRealTimers());

describe('showNote', () => {
  it('shows for a moment, one that says why something didn’t work a little longer', () => {
    vi.useFakeTimers();
    const ui = createEditorUiStore({ id: 't' });
    const note = () => ui.getState().pasteToast;
    showNote(ui, 'Added from the link');
    expect(note()).toEqual({ text: 'Added from the link', error: false });
    vi.advanceTimersByTime(2600);
    expect(note()).toBe(false);
    showNote(ui, 'No', true);
    vi.advanceTimersByTime(2600);
    expect(note()).toEqual({ text: 'No', error: true });
    vi.advanceTimersByTime(1900);
    expect(note()).toBe(false);
  });

  it('a newer one stays its own time, and one can be taken away', () => {
    vi.useFakeTimers();
    const ui = createEditorUiStore({ id: 't' });
    showNote(ui, 'First');
    vi.advanceTimersByTime(2000);
    showNote(ui, 'Second');
    vi.advanceTimersByTime(2000);
    expect(ui.getState().pasteToast).toMatchObject({ text: 'Second' });
    clearNote(ui);
    expect(ui.getState().pasteToast).toBe(false);
  });
});
