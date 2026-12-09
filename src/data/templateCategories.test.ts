import { describe, expect, it } from 'vitest';
import { FILED, MEME_CATEGORIES, categoryForName, nameKey } from './templateCategories';
import { templateKey } from '../utils/memeTemplateSources';
import { MEME_TEMPLATES, VIDEO_MEME_TEMPLATES } from './templates';
import { EXPLORE_CATEGORIES } from './exploreCategories';

// Our own content keeps the category it carries.
const OWN = ['social', 'formats', 'desi', 'animals', 'custom'];

describe('template categories', () => {
  it('file each name once', () => {
    const keys = MEME_CATEGORIES.flatMap((c) => FILED[c].map(nameKey));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('tell names apart the way the merged list does', () => {
    for (const name of ["Y'all Got Any More Of That", 'The Distracted Boyfriend', 'Gru\u2019s Plan (5 Panels)']) {
      expect(nameKey(name)).toBe(templateKey(name));
    }
  });

  it('give every built-in template a category the screens list', () => {
    const listed = new Set(EXPLORE_CATEGORIES.map((c) => c.id));
    for (const t of MEME_TEMPLATES as { name: string; category: string }[]) {
      if (t.category === 'custom') continue;
      expect(listed.has(t.category), `${t.name}: ${t.category}`).toBe(true);
      if (!OWN.includes(t.category)) expect(t.category, t.name).toBe(categoryForName(t.name));
    }
    for (const t of VIDEO_MEME_TEMPLATES as { name: string; category: string }[]) expect(listed.has(t.category) || t.category === 'trending', t.name).toBe(true);
  });
});
