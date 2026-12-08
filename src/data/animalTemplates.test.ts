// The animal photos: each has its file and CC0 source, and its two captions stay on the picture.
import { describe, it, expect } from 'vitest';
import { ANIMAL_TEMPLATES } from './animalTemplates';
import { EXPLORE_CATEGORIES } from './exploreCategories';
import { MEME_TEMPLATES } from './templates';

// As memeFormats.test.ts: a variable module name, as typecheck has no Node types here.
const FS = 'node:fs';
const { existsSync } = (await import(/* @vite-ignore */ FS)) as { existsSync: (path: string) => boolean };

describe('animal templates', () => {
  it('has twenty, with their own ids, names and photos', () => {
    expect(ANIMAL_TEMPLATES).toHaveLength(20);
    for (const field of ['id', 'name', 'imageUrl', 'sourceUrl'] as const) {
      expect(new Set(ANIMAL_TEMPLATES.map((t) => t[field])).size).toBe(20);
    }
  });

  it.each(ANIMAL_TEMPLATES.map((t) => [t.name, t] as const))('%s has its photo, its source and captions on the picture', (_name, t) => {
    expect(existsSync(t.imageUrl.replace(/^\.\//, 'public/'))).toBe(true);
    expect(t.source).toBe('cc0');
    expect(t.sourceUrl).toMatch(/^https:\/\/stocksnap\.io\/photo\/[A-Za-z0-9-]+$/);
    expect(t.defaultCaptions).toHaveLength(2);
    for (const c of t.defaultCaptions) {
      expect(c.text.trim()).not.toBe('');
      expect(c.x - c.width / 2).toBeGreaterThanOrEqual(0);
      expect(c.x + c.width / 2).toBeLessThanOrEqual(1);
      expect(c.y).toBeGreaterThan(0);
      expect(c.y).toBeLessThan(1);
    }
  });

  it('joins the template list under Explore\'s Animals', () => {
    const ids = MEME_TEMPLATES.map((t) => t.id);
    for (const t of ANIMAL_TEMPLATES) expect(ids).toContain(t.id);
    expect(EXPLORE_CATEGORIES.map((c) => c.id)).toContain('animals');
  });
});
