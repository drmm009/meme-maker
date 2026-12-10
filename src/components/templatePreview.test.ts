import { describe, expect, it } from 'vitest';
import { categoryName, isPhotoTemplate, similarTemplates, sourceName } from './templatePreview';

const photo = (id: string, category: string, trendingScore = 0) => ({ id, name: id, category, imageUrl: `${id}.jpg`, trendingScore });

describe('template preview', () => {
  it('names the category and where an online template comes from', () => {
    expect(categoryName(photo('a', 'comparison'))).toBe('Comparison & VS');
    expect(categoryName(photo('a', 'whatever'))).toBe('Meme');
    expect(categoryName({ id: 'v', type: 'video', category: 'reaction' })).toBe('Video');
    expect(categoryName({ id: 's', category: 'social' })).toBe('Social Cards');
    expect(sourceName({ id: 'imgflip-181913649' })).toBe('Imgflip');
    expect(sourceName({ id: 'memegen-3hd' })).toBe('memegen.link');
    expect(sourceName({ id: '91998305' })).toBe('');
  });

  it('offers the makers on photo memes only', () => {
    expect(isPhotoTemplate(photo('a', 'reaction'))).toBe(true);
    expect(isPhotoTemplate({ id: 'v', type: 'video', imageUrl: 'v.jpg' })).toBe(false);
    expect(isPhotoTemplate({ id: 's', category: 'social', imageUrl: 's.png' })).toBe(false);
    expect(isPhotoTemplate(photo('f', 'formats'))).toBe(false);
    expect(isPhotoTemplate({ ...photo('m', 'reaction'), editorMode: 'sticker' })).toBe(false);
  });

  it('shows its category-mates, the most trending first, never itself, a video only beside videos', () => {
    const list = [photo('a', 'work', 5), photo('b', 'work', 50), photo('c', 'reaction', 99), photo('d', 'work', 20), { id: 'v', type: 'video', category: 'work' }];
    expect(similarTemplates(list[0], list).map((t) => t.id)).toEqual(['b', 'd']);
    expect(similarTemplates(list[0], list, 1).map((t) => t.id)).toEqual(['b']);
    expect(similarTemplates(list[4], [...list, { id: 'w', type: 'video', category: 'work' }]).map((t) => t.id)).toEqual(['w']);
  });
});
