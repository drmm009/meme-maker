// The app's pages in the browser's history, so the phone's Back gesture or button (and Android's)
// works through them: each page is an entry, a sheet open over a page is one too, and Back closes
// an open sheet before it leaves the page. A focused maker's entry carries its link (#/stickers…,
// editor/makers.ts), which opens it again when reloaded or shared.
import { useEffect, useRef } from 'react';
import { MEME_TEMPLATES } from '../data/templates';
import { makerOfLink, makerTemplate } from '../components/editor/makers';
import { isView, linkOfView, viewOfLink, type View } from './views';
import type { AppTemplate } from './appTemplate';

// A sheet that Back closes before anything else, while it is open.
export interface BackSheet {
  open: boolean;
  close: () => void;
}

type Template = Parameters<typeof linkOfView>[1];

const here = () => window.location.pathname + window.location.search;

// Adds an entry, or takes over a sheet's entry that was handed over (leaveSheetEntry).
function enter(state: { view: View; modal?: string }, url: string) {
  if (window.history.state?.handOff) window.history.replaceState(state, '', url);
  else window.history.pushState(state, '', url);
}

// A sheet's own history entry while it is open, so Back closes it rather than leaving the page.
export function useSheetEntry(open: boolean, name: string, view: View) {
  useEffect(() => {
    if (open && window.history.state?.modal !== name) enter({ modal: name, view }, here());
  }, [open, name, view]);
}

// A sheet closed from itself (its close button, Escape, a tap outside): its entry goes too, so the
// next Back leaves the page rather than doing nothing.
// (Not once it is handed over: AI captions closes itself after its pick has opened the editor.)
export function closeSheetEntry(name: string) {
  const state = window.history.state;
  if (state?.modal === name && !state.handOff) window.history.back();
}

// A sheet that hands over to a page or another sheet (a tip's action, a caption picked): what it
// opens takes over its entry, so Back from that returns to the page under the sheet. When nothing
// takes it (the page was already showing), the entry goes as on closing.
export function leaveSheetEntry(name: string) {
  const state = window.history.state;
  if (state?.modal !== name) return;
  window.history.replaceState({ ...state, handOff: true }, '', here());
  setTimeout(() => {
    if (window.history.state?.handOff && window.history.state.modal === name) window.history.back();
  }, 0);
}

export function useAppHistory({ view, setView, template, sheets, openTemplate }: {
  view: View;
  setView: (view: View) => void;
  template: Template;
  // In the order Back closes them.
  sheets: BackSheet[];
  // Opens the editor on a template (a maker's link).
  openTemplate: (template: AppTemplate) => void;
}) {
  const latest = useRef({ sheets, setView, openTemplate });
  latest.current = { sheets, setView, openTemplate };

  // Back and Forward: an open sheet closes first; otherwise the entry's page.
  useEffect(() => {
    if (!isView(window.history.state?.view)) {
      // Keep the rest of the address (a sign-in coming back from Google carries its code in it).
      window.history.replaceState({ view: 'templates' }, '', here() + window.location.hash);
    }
    const onPopState = (event: PopStateEvent) => {
      const sheet = latest.current.sheets.find((s) => s.open);
      if (sheet) {
        sheet.close();
        return;
      }
      // Home stands in for a page only an older version had, in its entry too: Back goes on past it.
      const page = event.state?.view;
      if (page && !isView(page)) window.history.replaceState({ view: 'templates' }, '', here());
      latest.current.setView(isView(page) ? page : 'templates');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Each page is an entry, so Back returns to the one before.
  useEffect(() => {
    const url = here() + linkOfView(view, template);
    if (window.history.state?.view !== view || window.history.state?.handOff) {
      enter({ view }, url);
    } else if (here() + window.location.hash !== url) {
      window.history.replaceState(window.history.state, '', url);
    }
  }, [view, template]);

  // A link typed into the address bar while the app is open (#/stickers, #/gif…) opens its page, as
  // it does on a fresh load. Only for a new entry: the app's own entries carry a state, and Back and
  // Forward through them are handled above.
  useEffect(() => {
    const onHashChange = () => {
      if (window.history.state?.view) return;
      const hash = window.location.hash;
      const page = viewOfLink(hash);
      if (page) {
        latest.current.setView(page);
        return;
      }
      const maker = makerOfLink(hash);
      const opened = maker ? makerTemplate(maker, MEME_TEMPLATES as AppTemplate[]) : null;
      if (opened) latest.current.openTemplate(opened);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // The page the editor was opened from, for its Back button.
  const editorFrom = useRef<View | null>(null);
  const lastView = useRef(view);
  useEffect(() => {
    if (view === lastView.current) return;
    if (view === 'editor') editorFrom.current = lastView.current;
    lastView.current = view;
  }, [view]);

  return { editorFrom };
}
