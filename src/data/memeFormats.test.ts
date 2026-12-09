// MemeLime's own formats: each has its drawing, that drawing is the size the template says, its
// captions sit inside the picture, and they reach the template list in their category.
import { describe, it, expect } from 'vitest';
import { MEME_FORMATS } from './memeFormats';
import { MEME_TEMPLATES } from './templates';

// Drawings read from disk (as styles/glassBlur.test.ts does): the module name is a variable so
// typecheck, which has no Node types here, doesn't look for it.
const FS = 'node:fs';
const { readFileSync, existsSync } = (await import(/* @vite-ignore */ FS)) as {
  readFileSync: (path: string, encoding: 'utf8') => string;
  existsSync: (path: string) => boolean;
};

const fileOf = (url: string) => url.replace(/^\.\//, 'public/');

describe('meme formats', () => {
  it('has twenty-seven formats with unique ids', () => {
    expect(MEME_FORMATS).toHaveLength(27);
    expect(new Set(MEME_FORMATS.map((f) => f.id)).size).toBe(MEME_FORMATS.length);
  });

  it.each(MEME_FORMATS.map((f) => [f.id, f] as const))('%s has its own drawing at the right size', (_id, f) => {
    const file = fileOf(f.imageUrl);
    expect(existsSync(file)).toBe(true);
    const svg = readFileSync(file, 'utf8');
    expect(svg).toContain(`width="${f.width}"`);
    expect(svg).toContain(`height="${f.height}"`);
    // Drawn for the app: no pictures pulled in from anywhere else.
    expect(svg).not.toMatch(/<image\b|href="http/);
    if (f.previewUrl) {
      expect(existsSync(fileOf(f.previewUrl))).toBe(true);
      expect(readFileSync(fileOf(f.previewUrl), 'utf8')).not.toMatch(/<image\b|href="http/);
    }
  });

  it('gives the mostly blank drawings a card preview with their sample text', () => {
    const withPreview = MEME_FORMATS.filter((f) => f.previewUrl).map((f) => f.id);
    expect(withPreview).toEqual([
      'format-nobody-me',
      'format-hot-take-sign',
      'format-expectation-reality',
      'format-days-since',
      'format-wanted-poster',
      'format-achievement-unlocked',
      'format-receipt',
      'format-caution-sign',
    ]);
  });

  it.each(MEME_FORMATS.map((f) => [f.id, f] as const))('%s is ours and its captions sit on the picture', (_id, f) => {
    expect(f.source).toBe('own');
    expect(f.category).toBe('formats');
    expect(f.defaultCaptions.length).toBeGreaterThan(0);
    for (const c of f.defaultCaptions) {
      expect(c.text.trim()).not.toBe('');
      expect(c.x).toBeGreaterThan(0);
      expect(c.x).toBeLessThan(1);
      expect(c.y).toBeGreaterThan(0);
      expect(c.y).toBeLessThan(1);
      expect(c.width).toBeGreaterThan(0);
      expect(c.width).toBeLessThanOrEqual(1);
    }
  });

  it('joins the template list after the social cards', () => {
    const ids = MEME_TEMPLATES.map((t) => t.id);
    for (const f of MEME_FORMATS) expect(ids).toContain(f.id);
    expect(ids.indexOf(MEME_FORMATS[0].id)).toBeGreaterThan(ids.indexOf('social-whatsapp-card'));
  });
});
