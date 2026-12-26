import { describe, expect, it } from 'vitest';
import { REMIX_CARDS, REMIX_MEMES, remixTemplate } from './remixMemes';

// The module name is a variable so typecheck, which has no Node types here, doesn't look for it.
const FS = 'node:fs';
const { existsSync } = (await import(/* @vite-ignore */ FS)) as { existsSync: (file: string) => boolean };

describe('our finished memes', () => {
  it('are each their own, on a picture the app has, with words inside it', () => {
    expect(new Set(REMIX_MEMES.map((m) => m.id)).size).toBe(REMIX_MEMES.length);
    expect(new Set(REMIX_MEMES.map((m) => m.title)).size).toBe(REMIX_MEMES.length);
    for (const meme of REMIX_MEMES) {
      expect(existsSync(meme.imageUrl.replace('./', 'public/')), meme.imageUrl).toBe(true);
      expect(meme.captions.length).toBeGreaterThan(0);
      for (const { text, y } of meme.captions) {
        expect(text.trim()).toBe(text);
        expect(y, text).toBeGreaterThanOrEqual(0.1);
        expect(y, text).toBeLessThanOrEqual(0.9);
      }
    }
  });

  it('fill a row with ten different pictures', () => {
    expect(new Set(REMIX_MEMES.slice(0, 10).map((m) => m.imageUrl)).size).toBe(10);
  });

  it('are found by the words on them', () => {
    const words = (id: string) => REMIX_CARDS.find((c) => c.remix.id === id)!.tags;
    expect(words('post-18')).toContain('Walking into the gym on day 1 like it’s day 300');
    expect(words('post-18')).toContain('gym');
  });

  it('open in the editor as their cards look: the same picture, the words in capitals where the card has them', () => {
    const meme = REMIX_MEMES.find((m) => m.captions.length === 2)!;
    const template = remixTemplate(meme);
    expect(template.imageUrl).toBe(meme.imageUrl);
    expect(template.defaultCaptions.map((c) => [c.text, c.y])).toEqual(meme.captions.map((c) => [c.text.toUpperCase(), c.y]));
    // Shrunk to two lines at most, so a long one stays on the picture.
    for (const c of template.defaultCaptions) expect(c).toMatchObject({ autoFit: true, maxLines: 2 });
  });
});
