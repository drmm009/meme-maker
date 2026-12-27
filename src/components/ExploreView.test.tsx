// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import ExploreView from './ExploreView';
import { REMIX_MEMES } from '../data/remixMemes';
import { MEME_TEMPLATES } from '../data/templates';
import { trendingTemplates } from '../utils/templateOrder';
import * as memeService from '../services/memeService';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function stubBrowserAPIs() {
  if (!window.matchMedia) {
    window.matchMedia = () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
    }) as unknown as MediaQueryList;
  }
  if (!window.requestAnimationFrame) {
    window.requestAnimationFrame = (cb) => setTimeout(cb, 0);
    window.cancelAnimationFrame = (id) => clearTimeout(id);
  }
  if (!Element.prototype.scrollTo) {
    Element.prototype.scrollTo = vi.fn();
  }
  globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline'));
}

describe('ExploreView', () => {
  beforeEach(() => {
    stubBrowserAPIs();
  });

  it('renders search bar and category tags slider', () => {
    render(<ExploreView onSelectTemplate={() => {}} />);
    expect(screen.getByPlaceholderText(/search templates/i)).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'All' })).toBeTruthy();
    expect(screen.queryByRole('tab', { name: /all templates/i })).toBeNull();
    expect(screen.getByRole('tab', { name: /trending/i })).toBeTruthy();
  });

  it('keeps the social cards out of Trending, and shows them by their own previews', () => {
    const { container } = render(<ExploreView onSelectTemplate={() => {}} initialCategory="trending" />);
    expect(screen.queryByText('Tweet / X Post Card')).toBeNull();
    cleanup();
    render(<ExploreView onSelectTemplate={() => {}} initialCategory="social" />);
    const srcs = [...document.querySelectorAll('.ex-card-pic img')].map((i) => i.getAttribute('src'));
    expect(srcs.some((src) => /social-previews\/tweet\.svg/.test(src || ''))).toBe(true);
    expect(container).toBeTruthy();
  });

  it('filters to empty state on unknown query', async () => {
    render(<ExploreView onSelectTemplate={() => {}} />);
    fireEvent.change(screen.getByPlaceholderText(/search templates/i), {
      target: { value: 'zzz-no-such-meme-zzz' },
    });
    expect(await screen.findByText(/no meme templates found/i)).toBeTruthy();
  });

  it('allows selecting a template', () => {
    const onSelectTemplate = vi.fn();
    render(<ExploreView onSelectTemplate={onSelectTemplate} initialCategory="trending" />);
    const cards = screen.getAllByRole('button');
    expect(cards.length).toBeGreaterThan(0);
  });

  it('shows a shelf per category, and See All opens that category as a grid', () => {
    render(<ExploreView onSelectTemplate={() => {}} initialCategory="all" />);
    expect(screen.getByRole('heading', { name: 'Trending Memes' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'See all Trending Memes' }));
    expect(screen.getByRole('tab', { name: /trending/i }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('heading', { name: 'Trending' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Trending Memes' })).toBeNull();
  });

  it('opens a template, and stars one into My Favorites', () => {
    localStorage.removeItem('meme_favorite_templates');
    const onSelectTemplate = vi.fn();
    render(<ExploreView onSelectTemplate={onSelectTemplate} initialCategory="social" />);
    fireEvent.click(screen.getByRole('button', { name: /^(?!Add).*X Post Card/ }));
    expect(onSelectTemplate).toHaveBeenCalledWith(expect.objectContaining({ id: 'social-tweet-card' }));

    fireEvent.click(screen.getByRole('button', { name: 'Add Tweet / X Post Card to favorites' }));
    expect(JSON.parse(localStorage.getItem('meme_favorite_templates') ?? 'null')).toEqual(['social-tweet-card']);
    fireEvent.click(screen.getByRole('tab', { name: /my favorites/i }));
    expect(screen.getByRole('button', { name: 'Remove Tweet / X Post Card from favorites' })).toBeTruthy();
    localStorage.removeItem('meme_favorite_templates');
  });

  it("shows a card's template in the preview sheet, with the page's templates, when the app has one", () => {
    const onSelectTemplate = vi.fn();
    const onPreviewTemplate = vi.fn();
    render(<ExploreView onSelectTemplate={onSelectTemplate} onPreviewTemplate={onPreviewTemplate} initialCategory="social" />);
    fireEvent.click(screen.getByRole('button', { name: /^(?!Add).*X Post Card/ }));
    expect(onPreviewTemplate).toHaveBeenCalledWith(expect.objectContaining({ id: 'social-tweet-card' }), expect.any(Array));
    expect(onPreviewTemplate.mock.calls[0][1].length).toBeGreaterThan(1);
    expect(onSelectTemplate).not.toHaveBeenCalled();
  });

  it('has our finished memes under Remix, in their own order: a tap opens one with no preview', () => {
    const onRemix = vi.fn();
    const onPreviewTemplate = vi.fn();
    render(<ExploreView onSelectTemplate={() => {}} onPreviewTemplate={onPreviewTemplate} onRemix={onRemix} />);
    const row = screen.getByRole('region', { name: 'Remix a meme' });
    expect(row.querySelectorAll('article')).toHaveLength(10);
    fireEvent.click(screen.getByRole('button', { name: 'See all Remix a meme' }));
    expect(screen.getByRole('tab', { name: 'Remix' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(`${REMIX_MEMES.length} memes`)).toBeTruthy();
    const cards = screen.getAllByRole('button', { name: /^Remix / });
    expect(new Set(cards.map((c) => c.querySelector('.ex-card-name')!.textContent))).toEqual(new Set(REMIX_MEMES.map((m) => m.title)));
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^Remix ${REMIX_MEMES[0].title}:`) }));
    expect(onRemix).toHaveBeenCalledWith(REMIX_MEMES[0]);
    expect(onPreviewTemplate).not.toHaveBeenCalled();
  });

  it('finds a finished meme by the words on it', async () => {
    render(<ExploreView onSelectTemplate={() => {}} />);
    fireEvent.change(screen.getByPlaceholderText(/search templates/i), { target: { value: 'like it owes me money' } });
    expect(await screen.findByRole('button', { name: /^Remix Snooze button/ })).toBeTruthy();
    expect(screen.getByText('1 meme')).toBeTruthy();
  });

  it('sorts from the Sort menu, ticking the picked order', () => {
    render(<ExploreView onSelectTemplate={() => {}} initialCategory="social" />);
    fireEvent.click(screen.getByRole('button', { name: 'Sort templates' }));
    expect(screen.getByRole('menuitemradio', { name: 'Trending' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Name' }));
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Sort templates' }));
    expect(screen.getByRole('menuitemradio', { name: 'Name' }).getAttribute('aria-checked')).toBe('true');
  });

  it('keeps active category button visible in screen when category changes', async () => {
    const scrollToSpy = vi.spyOn(Element.prototype, 'scrollTo').mockImplementation(() => {});
    render(<ExploreView onSelectTemplate={() => {}} initialCategory="all" />);

    const desiTab = screen.getByRole('tab', { name: /bollywood culture/i });
    expect(desiTab).toBeTruthy();

    fireEvent.click(desiTab);
    expect(desiTab.getAttribute('aria-selected')).toBe('true');

    // Give requestAnimationFrame timer a turn to execute scroll
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(scrollToSpy).toHaveBeenCalled();
  });

  it("shows the list the database and the online sources make, in the built-in one's place", async () => {
    const spy = vi.spyOn(memeService, 'fetchOpenSourceMemes').mockResolvedValue([
      { id: 'animal-judging-cat', name: 'Cat From The Database', category: 'animals', imageUrl: 'https://cdn.test/cat.webp', tags: [] },
    ]);
    render(<ExploreView onSelectTemplate={() => {}} initialCategory="animals" />);
    expect((await screen.findAllByText('Cat From The Database')).length).toBe(1);
    expect(screen.queryByText('Judging Cat')).toBeNull();
    expect(screen.queryByText('Angry Owl')).toBeNull();
    expect(spy).toHaveBeenCalled();
  });

  it('puts a template filed under Work or Relationships on that shelf, whatever its name', async () => {
    vi.spyOn(memeService, 'fetchOpenSourceMemes').mockResolvedValue([
      { id: 'classic-a', name: 'Quiet Office Guy', category: 'work', imageUrl: 'https://cdn.test/a.webp', tags: [] },
      { id: 'classic-b', name: 'Sofa Pair', category: 'relatable', imageUrl: 'https://cdn.test/b.webp', tags: [] },
    ]);
    const { unmount } = render(<ExploreView onSelectTemplate={() => {}} initialCategory="work" />);
    expect(await screen.findByText('Quiet Office Guy')).toBeTruthy();
    expect(screen.queryByText('Sofa Pair')).toBeNull();
    unmount();
    render(<ExploreView onSelectTemplate={() => {}} initialCategory="relatable" />);
    expect(await screen.findByText('Sofa Pair')).toBeTruthy();
  });

  it("fills a shelf with its category's highest scores, wherever they come in the list", async () => {
    vi.spyOn(memeService, 'fetchOpenSourceMemes').mockResolvedValue([
      ...Array.from({ length: 12 }, (_, i) => ({ id: `low-${i}`, name: `Low Work ${i}`, category: 'work', trendingScore: 5, imageUrl: 'https://cdn.test/l.webp', tags: [] })),
      { id: 'classic-top', name: 'Top Work Pick', category: 'work', trendingScore: 120, imageUrl: 'https://cdn.test/t.webp', tags: [] },
    ]);
    render(<ExploreView onSelectTemplate={() => {}} />);
    const shelf = screen.getByRole('region', { name: 'Work & 9-to-5 Memes' });
    expect(await within(shelf).findByText('Top Work Pick')).toBeTruthy();
    expect(shelf.querySelector('article')!.textContent).toContain('Top Work Pick');
  });

  it('shows the exact same Trending templates and order as Home on both the shelf and Trending tab', () => {
    const expectedNames = trendingTemplates(MEME_TEMPLATES).map((t) => t.name);
    expect(expectedNames).toHaveLength(10);

    render(<ExploreView onSelectTemplate={() => {}} initialCategory="all" />);
    const shelf = screen.getByRole('region', { name: 'Trending Memes' });
    const shelfNames = [...shelf.querySelectorAll('.ex-card-name')].map((el) => el.textContent);
    expect(shelfNames).toEqual(expectedNames);

    fireEvent.click(screen.getByRole('button', { name: 'See all Trending Memes' }));
    const wallCols = [...document.querySelectorAll('.ex-wall-col')];
    const wallNames = [...document.querySelectorAll('.ex-card-name')].map((el) => el.textContent);
    const wallRanks = [...document.querySelectorAll('.ex-rank')].map((el) => Number(el.textContent));
    expect(wallNames).toHaveLength(10);
    expect(new Set(wallNames)).toEqual(new Set(expectedNames));
    expect(new Set(wallRanks)).toEqual(new Set(Array.from({ length: 10 }, (_, i) => i + 1)));
    expect(wallCols.map((col) => col.querySelector('.ex-card-name')?.textContent)).toEqual(expectedNames.slice(0, wallCols.length));
    expect(wallCols.map((col) => Number(col.querySelector('.ex-rank')?.textContent))).toEqual(wallCols.map((_, i) => i + 1));

    // Re-sorting hides chart ranks so A-Z doesn't show misleading positions.
    fireEvent.click(screen.getByRole('button', { name: 'Sort templates' }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Name' }));
    expect(document.querySelectorAll('.ex-rank')).toHaveLength(0);
  });

  it('ranks late high-score templates into Trending even without a trending tag', async () => {
    vi.spyOn(memeService, 'fetchOpenSourceMemes').mockResolvedValue([
      { id: 'low-tagged', name: 'Low Tagged', category: 'classic', tag: 'trending', trendingScore: 90, imageUrl: 'https://cdn.test/a.webp', tags: [] },
      ...Array.from({ length: 14 }, (_, i) => ({ id: `mid-${i}`, name: `Mid ${i}`, category: 'classic', trendingScore: 50 + i, imageUrl: `https://cdn.test/m${i}.webp`, tags: [] })),
      { id: 'social-top', name: 'Top Social', category: 'social', trendingScore: 999, imageUrl: 'https://cdn.test/s.webp', tags: ['social'] },
      { id: 'late-top', name: 'Late Viral', category: 'desi', trendingScore: 250, imageUrl: 'https://cdn.test/v.webp', tags: [] },
    ]);
    render(<ExploreView onSelectTemplate={() => {}} initialCategory="trending" />);
    expect(await screen.findByText('Late Viral')).toBeTruthy();
    const names = [...document.querySelectorAll('.ex-card-name')].map((el) => el.textContent);
    const firstRow = [...document.querySelectorAll('.ex-wall-col')].map((col) => col.querySelector('.ex-card-name')?.textContent);
    expect(names).toHaveLength(10);
    expect(firstRow.slice(0, 2)).toEqual(['Late Viral', 'Low Tagged']);
    expect(names).not.toContain('Top Social');
  });
});
