// The editor's two stores for a test's template, and what wraps a hook or component in them.
import type { ReactNode } from 'react';
import { createMemeEditorStore, MemeEditorStoreContext } from '../store/useMemeEditorStore';
import { createEditorUiStore, EditorUiStoreContext } from '../store/useEditorUiStore';
import type { EditorTemplate } from '../store/useMemeEditorStore';

export const editorStores = (template: object = { id: 't', name: 'Test', defaultCaptions: [] }) => {
  const doc = createMemeEditorStore(template as EditorTemplate);
  const ui = createEditorUiStore(template as EditorTemplate);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemeEditorStoreContext.Provider value={doc}>
      <EditorUiStoreContext.Provider value={ui}>{children}</EditorUiStoreContext.Provider>
    </MemeEditorStoreContext.Provider>
  );
  return { doc, ui, wrapper, steps: () => doc.temporal.getState().pastStates.length };
};
