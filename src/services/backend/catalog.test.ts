// The catalog from the database in the app's template shape, laid over the built-in list.
import { describe, it, expect } from 'vitest';
import { catalogTemplate, overlayCatalog } from './catalog';
import type { CatalogRow } from './catalog';
import { MEDIA_BASE } from './config';

// Files are served from VITE_MEDIA_BASE ('./' by default; the CDN in the published site's .env.local).
const at = (path: string) => `${MEDIA_BASE}${path}`;

const row = (over: Partial<CatalogRow> = {}): CatalogRow => ({
  id: 'format-tier-list',
  kind: 'image',
  name: 'Tier List',
  category_id: 'formats',
  tags: ['formats', 'tier list'],
  language: null,
  media_path: 'images/formats/tier-list.svg',
  thumb_path: 'images/formats/tier-list.svg',
  preview_path: null,
  width: 1080,
  height: 1080,
  duration_ms: null,
  default_captions: [{ text: 'Sleeping in', x: 0.59, y: 0.1 }],
  options: { aspectRatio: '1:1', canvasBgColor: '#ffffff', tag: 'new' },
  source: 'own',
  license: 'MemeLime original',
  attribution: null,
  editorial_score: 92,
  ...over,
});

describe('catalog templates', () => {
  it('turns a picture row into a template the editor opens, its files under the media base', () => {
    const t = catalogTemplate(row());
    expect(t).toMatchObject({
      id: 'format-tier-list',
      name: 'Tier List',
      category: 'formats',
      imageUrl: at('images/formats/tier-list.svg'),
      fallbackUrl: at('images/formats/tier-list.svg'),
      width: 1080,
      height: 1080,
      aspectRatio: '1:1',
      canvasBgColor: '#ffffff',
      trendingScore: 92,
      source: 'own',
      fromCatalog: true,
    });
    expect(t.defaultCaptions).toEqual([{ text: 'Sleeping in', x: 0.59, y: 0.1 }]);
    expect(t).not.toHaveProperty('previewUrl');
  });

  it('gives a card preview when the row has one, and lets the row win over its options', () => {
    const t = catalogTemplate(row({ preview_path: 'images/formats/previews/x.svg', options: { name: 'Not this', tag: 'new' } }));
    expect(t.previewUrl).toBe(at('images/formats/previews/x.svg'));
    expect(t.name).toBe('Tier List');
  });

  it('turns a clip row into a video template', () => {
    const t = catalogTemplate(row({ id: 'clip-laugh', kind: 'video', media_path: 'clips/laugh.mp4', thumb_path: 'clips/laugh.webp', duration_ms: 2400 }));
    expect(t).toMatchObject({ type: 'video', videoUrl: at('clips/laugh.mp4'), thumbnailUrl: at('clips/laugh.webp'), durationMs: 2400 });
    expect(t).not.toHaveProperty('imageUrl');
  });

  it('lays the catalog over the built-in list: same id in place, new ones after', () => {
    const local = [{ id: 'social-tweet-card', name: 'Tweet' }, { id: 'format-tier-list', name: 'Old Tier List' }, { id: 'drake', name: 'Drake' }];
    const catalog = [catalogTemplate(row()), catalogTemplate(row({ id: 'cat-wave', name: 'Cat Wave' }))];
    const out = overlayCatalog(local, catalog);
    expect(out.map((t) => t.id)).toEqual(['social-tweet-card', 'format-tier-list', 'drake', 'cat-wave']);
    expect(out[1].name).toBe('Tier List');
  });

  it('drops one of our own templates the catalog no longer lists', () => {
    const local = [{ id: 'format-tier-list', name: 'Tier List', source: 'own' }, { id: 'animal-gone', name: 'Gone', source: 'cc0' }, { id: 'drake', name: 'Drake' }];
    expect(overlayCatalog(local, [catalogTemplate(row())]).map((t) => t.id)).toEqual(['format-tier-list', 'drake']);
    expect(overlayCatalog(local, [])).toEqual(local);
  });

  it('leaves the built-in list alone with no catalog', () => {
    const local = [{ id: 'a', name: 'A' }];
    expect(overlayCatalog(local, [])).toEqual(local);
  });
});
