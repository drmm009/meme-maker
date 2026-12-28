// The page under the app: back to the top on each page or template, kept still on a full-screen
// page (the editors, the GIF maker, the admin), and while any sheet or modal is open.
import { useEffect } from 'react';
import { isFullScreen, type View } from './views';

const both = () => [document.documentElement, document.body];

export function usePageLocks(view: View, template: unknown) {
  const locked = isFullScreen(view);

  useEffect(() => {
    window.scrollTo(0, 0);
    for (const el of both()) el.scrollTop = 0;
  }, [view, template]);

  // Only toggle the root lock when entering/leaving full-screen views, so switching templates
  // inside an editor never tears down and rebuilds the iOS standalone viewport lock.
  useEffect(() => {
    for (const el of both()) el.classList.toggle('editor-view-locked', locked);
    return () => {
      for (const el of both()) el.classList.remove('editor-view-locked');
    };
  }, [locked]);

  // Any .modal-backdrop in the page, wherever it came from, stops the page behind it scrolling.
  useEffect(() => {
    const update = () => {
      const open = document.querySelector('.modal-backdrop') !== null;
      for (const el of both()) el.classList.toggle('modal-open', open);
      document.body.style.overflow = open ? 'hidden' : '';
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      for (const el of both()) el.classList.remove('modal-open');
      document.body.style.overflow = '';
    };
  }, []);
}
