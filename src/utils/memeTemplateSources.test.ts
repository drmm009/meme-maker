import { describe, it, expect } from 'vitest';
import { autoCaptions, fromImgflip, fromMemegen, mergeTemplates, templateCategory, templateKey } from './memeTemplateSources';
import { MEME_TEMPLATES } from '../data/templates';

describe('meme template sources', () => {
  it('maps Imgflip and memegen templates to the editor’s shape', () => {
    expect(fromImgflip({ id: '181913649', name: 'Drake Hotline Bling', url: 'https://i.imgflip.com/30b1gx.jpg', width: 1200, height: 1200, box_count: 2 }, 0))
      .toMatchObject({ id: 'imgflip-181913649', category: 'comparison', imageUrl: 'https://i.imgflip.com/30b1gx.jpg', boxCount: 2, trendingScore: 100 });
    const dragon = fromMemegen({ id: '3hd', name: 'Three-Headed Dragon', lines: 3, blank: 'https://api.memegen.link/images/3hd.jpg', keywords: ['King Ghidorah'] });
    expect(dragon).toMatchObject({ id: 'memegen-3hd', category: 'comparison', imageUrl: 'https://api.memegen.link/images/3hd.jpg', tags: ['king ghidorah'], trendingScore: 0 });
    expect(dragon.defaultCaptions.map((c) => [c.text, c.y])).toEqual([['TOP TEXT', 0.12], ['TEXT 2', 0.5], ['BOTTOM TEXT', 0.88]]);
  });

  it('places one caption at the bottom and two at top and bottom', () => {
    expect(autoCaptions('x', 1).map((c) => [c.text, c.y])).toEqual([['BOTTOM TEXT', 0.85]]);
    expect(autoCaptions('x', 2).map((c) => c.y)).toEqual([0.15, 0.85]);
    expect(autoCaptions('x', 9)).toHaveLength(4);
  });

  it('files a template by its name, the same wherever it comes from, and an unknown one as a classic', () => {
    expect(templateCategory('Two Buttons')).toBe('comparison');
    expect(templateCategory('the two-buttons')).toBe('comparison');
    expect(templateCategory('Expanding Brain')).toBe('comparison');
    expect(templateCategory('Hide the Pain Harold')).toBe('reaction');
    expect(templateCategory('Boardroom Meeting Suggestion')).toBe('work');
    // Not "relatable" for having "cat" in it, nor "reaction" for "guy".
    expect(templateCategory('Woman Yelling At Cat')).toBe('classic');
    expect(templateCategory('Some Obscure Macro')).toBe('classic');
  });

  it('keeps each meme once, the earlier list winning', () => {
    expect(templateKey('The Distracted Boyfriend')).toBe(templateKey('distracted-boyfriend'));
    const merged = mergeTemplates([{ name: 'Distracted Boyfriend', from: 'local' }], [{ name: 'distracted boyfriend', from: 'imgflip' }, { name: 'Two Buttons', from: 'imgflip' }], [{ name: 'Two buttons', from: 'memegen' }, { name: 'Stonks', from: 'memegen' }]);
    expect(merged.map((t) => [t.name, t.from])).toEqual([['Distracted Boyfriend', 'local'], ['Two Buttons', 'imgflip'], ['Stonks', 'memegen']]);
  });

  it('keeps one of the same picture under two names, whichever list it comes from', () => {
    const names = (...lists: { name: string; imageUrl?: string }[][]) => mergeTemplates(...lists).map((t) => t.name);
    expect(names([{ name: 'Two Buttons' }], [{ name: 'Daily Struggle' }])).toEqual(['Two Buttons']);
    // The kept name wins even when its copy comes first.
    expect(names([{ name: 'Look At Me' }, { name: "I'm The Captain Now" }], [{ name: 'I am the Captain Now' }])).toEqual(["I'm The Captain Now"]);
    // With the kept one missing (its source is offline), one copy stands in.
    expect(names([{ name: 'Look At Me' }], [{ name: 'I am the Captain Now' }])).toEqual(['Look At Me']);
    expect(names([{ name: 'A', imageUrl: 'https://x.test/1.jpg' }], [{ name: 'B', imageUrl: 'https://x.test/1.jpg' }])).toEqual(['A']);
  });

  it('has no meme twice in the built-in list', () => {
    const list = MEME_TEMPLATES as { id: string; name: string; imageUrl?: string }[];
    expect(mergeTemplates(list).map((t) => t.id)).toEqual(list.map((t) => t.id));
  });
});
