// The app's pages (App.tsx's currentView) and the links that open them.
import { GIF_MAKER_LINK } from '../components/gif-maker/gifPlan';
import { linkOfTemplate } from '../components/editor/makers';

const VIEWS = ['templates', 'explore', 'gallery', 'custom-builder', 'editor', 'video-editor', 'gif', 'admin'] as const;
export type View = (typeof VIEWS)[number];

// Whether a page kept in the browser's history is one the app has: an older version's may be gone.
export const isView = (name: unknown): name is View => (VIEWS as readonly unknown[]).includes(name);

// The templates admin (memelime.com/#admin, or Account > Add templates), for admins only.
export const ADMIN_LINK = '#admin';

// Pages that take the whole screen: no site header or dock, and the page doesn't scroll.
export const FULL_SCREEN_VIEWS: readonly View[] = ['editor', 'video-editor', 'gif', 'admin'];
export const isFullScreen = (view: View) => FULL_SCREEN_VIEWS.includes(view);

// Pages that hide the site header on a phone (their own title takes its place).
export const HEADERLESS_ON_PHONE: readonly View[] = ['explore', 'gallery', 'custom-builder'];

// The builder's pages: the Builder link in the site nav resumes the last of them.
export const BUILDER_VIEWS: readonly View[] = ['custom-builder', 'editor', 'video-editor'];

// The page a link opens on its own (the GIF maker, the admin), or null. Makers' links open the
// editor on a template instead (editor/makers.ts).
export const viewOfLink = (hash: string): View | null =>
  hash === GIF_MAKER_LINK ? 'gif' : hash === ADMIN_LINK ? 'admin' : null;

// A page's address: a focused maker's link (#/stickers…), the GIF maker's or the admin's, else none.
export const linkOfView = (view: View, template: Parameters<typeof linkOfTemplate>[0]): string =>
  view === 'editor' ? linkOfTemplate(template) : view === 'gif' ? GIF_MAKER_LINK : view === 'admin' ? ADMIN_LINK : '';
