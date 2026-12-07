import { useEffect } from 'react';
import { useEditorUiStore, useEditorUiStoreApi } from '../store/useEditorUiStore';
import { SHEET_PLACE } from './toolList';
import type { DeskTool } from './toolList';

interface UiState {
  sheet: string | null;
  deskTool: DeskTool | null;
  deskSections: Record<string, boolean>;
}

// Anything in the editor that opens a sheet (the start card's Templates, a new bubble, the ? key) shows it where
// it lives on a desktop instead: the rail tool's panel, or the inspector's section, unfolded and scrolled to.
// The sheet itself then counts as shut, so a click round the canvas goes straight to deselecting.
export function useDeskRouting(active: boolean) {
  const sheet: string | null = useEditorUiStore((s: UiState) => s.sheet);
  const api = useEditorUiStoreApi() as unknown as { getState(): UiState; setState(patch: object): void };
  useEffect(() => {
    const place = active && sheet ? SHEET_PLACE[sheet] : null;
    if (!place) return;
    // Not closeSheet, which would forget the panel a start card opened Templates for.
    if ('tool' in place) {
      api.setState({ sheet: null, sheetFromPill: false, deskTool: place.tool });
      return;
    }
    api.setState({ sheet: null, sheetFromPill: false, deskSections: { ...api.getState().deskSections, [place.section]: true } });
    requestAnimationFrame(() => {
      document.querySelector(`.de-inspector [data-desk-section="${place.section}"]`)?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    });
  }, [active, sheet, api]);
}
