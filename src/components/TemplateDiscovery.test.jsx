// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, cleanup, within, waitFor } from '@testing-library/react';
import TemplateDiscovery from './TemplateDiscovery';
import { templateNumericId } from '../utils/templateOrder';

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
    });
  }
  if (!window.requestAnimationFrame) {
    window.requestAnimationFrame = (cb) => setTimeout(cb, 0);
    window.cancelAnimationFrame = (id) => clearTimeout(id);
  }
  global.fetch = vi.fn().mockRejectedValue(new Error('offline'));
}

describe('TemplateDiscovery', () => {
  beforeEach(() => {
    stubBrowserAPIs();
  });

  it('renders search bar, category chips, hero CTA and curated shelves', async () => {
    const onNavigateExplore = vi.fn();
    render(<TemplateDiscovery onSelectTemplate={() => {}} onCreateCustom={() => {}} onNavigateExplore={onNavigateExplore} />);
    expect(screen.getByPlaceholderText(/search memes, templates/i)).toBeTruthy();
    // The headline: its pill over its title (the second, No sign-up required, hidden till its turn).
    expect(screen.getByText('100% free app')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Meme anything in seconds.' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Cook memes that slap. No cap.' })).toBeNull();
    expect(screen.queryByText('Free, no sign-up. Your saves stay on this device.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Create now' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /trending memes/i })).toBeTruthy();

    // A chip's key slides over to it first, as on Explore; Explore opens as it lands.
    const desi = screen.getByRole('button', { name: /desi/i });
    fireEvent.click(desi);
    expect(desi.getAttribute('aria-pressed')).toBe('true');
    expect(onNavigateExplore).not.toHaveBeenCalled();
    await waitFor(() => expect(onNavigateExplore).toHaveBeenLastCalledWith('desi'));
  }, 60000);

  it('uses the same search field and category chips as Explore', () => {
    const { container } = render(<TemplateDiscovery onSelectTemplate={() => {}} onCreateCustom={() => {}} />);
    const search = screen.getByPlaceholderText(/search memes, templates/i);
    expect(search.closest('.ios-search')).toBeTruthy();
    const chips = screen.getByRole('group', { name: 'Template categories' });
    expect(chips.classList.contains('ex-chips')).toBe(true);
    expect(chips.querySelector('.ex-chips-key')).toBeTruthy();
    const names = Array.from(chips.querySelectorAll('.ex-chip')).map((b) => b.textContent);
    expect(names).toEqual(['Trending', 'Desi', 'Reaction', 'Formats', 'Relatable']);
    expect(within(chips).getByRole('button', { name: 'Trending' }).getAttribute('aria-pressed')).toBe('true');
    // Searching picks none.
    fireEvent.change(search, { target: { value: 'drake' } });
    expect(container.querySelector('.ex-chip[aria-pressed="true"]')).toBeNull();
  });

  it('puts the hero banner above the search field and keeps it while a search is typed', () => {
    const { container } = render(<TemplateDiscovery onSelectTemplate={() => {}} onCreateCustom={() => {}} />);
    const banner = container.querySelector('.hb-main');
    const search = screen.getByPlaceholderText(/search memes, templates/i);
    expect(banner.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.change(search, { target: { value: 'drake' } });
    expect(container.querySelector('.hb-main')).toBeTruthy();
  });

  it('filters templates live when typing in the Home search bar', () => {
    render(<TemplateDiscovery onSelectTemplate={() => {}} onCreateCustom={() => {}} />);
    const input = screen.getByPlaceholderText(/search memes, templates/i);
    fireEvent.change(input, { target: { value: 'drake' } });
    expect(screen.getByRole('button', { name: /back to featured/i })).toBeTruthy();
  });

  it('renders the full-width hero banner: the lime cut over meme templates, and the Create now CTA', () => {
    const onOpenCreator = vi.fn();
    const { container } = render(
      <TemplateDiscovery onSelectTemplate={() => {}} onCreateCustom={() => {}} onOpenCreator={onOpenCreator} />
    );
    expect(container.querySelector('.hb-bento')).toBeTruthy();
    expect(container.querySelector('.hb-main')).toBeTruthy();
    expect(container.querySelector('.hb-side')).toBeNull();
    // The cat, the doge and the lime ring are retired.
    expect(container.querySelector('.hb-main-art, .hb-cast-frame, .hb-cast-ring, .hb-eyebrow')).toBeNull();
    // The lime: cut over the catalog's templates, decorative.
    const lime = container.querySelector('.hb-main .hr-stage');
    expect(lime?.getAttribute('aria-hidden')).toBe('true');
    expect(lime?.querySelector('svg.hl-lime .hl-mosaic image')?.getAttribute('href')).toMatch(/^(\.\/images\/|https:\/\/i\.imgflip\.com\/)/);
    fireEvent.click(screen.getByRole('button', { name: 'Create now' }));
    expect(onOpenCreator).toHaveBeenCalledTimes(1);
  });

  it('has no meme universe card', () => {
    const { container } = render(<TemplateDiscovery onSelectTemplate={() => {}} onCreateCustom={() => {}} />);
    expect(screen.queryByRole('region', { name: 'Meme Templates Universe' })).toBeNull();
    expect(container.querySelector('.ts-swirl-card')).toBeNull();
  });

  it('has no separate motion showcase section: the maker cards carry their own motion', () => {
    const { container } = render(<TemplateDiscovery onSelectTemplate={() => {}} onCreateCustom={() => {}} />);
    expect(screen.queryByRole('region', { name: 'Featured Studio Showcases' })).toBeNull();
    expect(container.querySelector('.ms-card')).toBeNull();
    const makers = screen.getByRole('navigation', { name: 'Makers' });
    expect(makers.querySelector('.mf-card--video .mo-vid')).toBeTruthy();
  });

  it('navigates to explore when See all is clicked', () => {
    const onNavigateExplore = vi.fn();
    render(
      <TemplateDiscovery
        onSelectTemplate={() => {}}
        onCreateCustom={() => {}}
        onNavigateExplore={onNavigateExplore}
      />
    );
    // Each row's See all opens its own category on Explore.
    fireEvent.click(screen.getByRole('button', { name: 'See all Trending Memes' }));
    expect(onNavigateExplore).toHaveBeenLastCalledWith('trending');
    fireEvent.click(screen.getByRole('button', { name: 'See all Social Media Cards' }));
    expect(onNavigateExplore).toHaveBeenLastCalledWith('social');
    fireEvent.click(screen.getByRole('button', { name: 'See all Work & Office' }));
    expect(onNavigateExplore).toHaveBeenLastCalledWith('work');
  }, 30000);

  it('shows its rows as Explore does: Trending as a chart, each card with a star', () => {
    const { container } = render(<TemplateDiscovery onSelectTemplate={() => {}} onCreateCustom={() => {}} />);
    const trending = screen.getByRole('region', { name: 'Trending Memes' });
    expect(trending.querySelector('.ex-shelf--ranked')).toBeTruthy();
    expect(trending.querySelectorAll('.ex-rank').length).toBeGreaterThan(2);
    for (const name of ['Social Media Cards', 'Work & Office', 'Relationships & Life', 'Reaction & Classic']) {
      const row = screen.getByRole('region', { name });
      expect(row.querySelector('.ex-shelf')).toBeTruthy();
      expect(row.querySelector('.ex-rank')).toBeNull();
    }
    // The old Home-only rows are gone.
    expect(container.querySelector('.curated-shelf-section')).toBeNull();
    const star = within(trending).getAllByRole('button', { name: /^Add .* to favorites$/ })[0];
    fireEvent.click(star);
    expect(star.getAttribute('aria-pressed')).toBe('true');
  }, 30000);

  it('shows the makers as tiles on Home', () => {
    const onSelectTemplate = vi.fn();
    const onCreateCustom = vi.fn();
    const onOpenGifMaker = vi.fn();
    render(<TemplateDiscovery onSelectTemplate={onSelectTemplate} onCreateCustom={onCreateCustom} onOpenGifMaker={onOpenGifMaker} />);
    const tiles = screen.getByRole('navigation', { name: 'Makers' });
    for (const name of ['Meme video', 'Stickers', 'Face swap', 'AI meme', 'GIF maker']) {
      expect(within(tiles).getByRole('button', { name })).toBeTruthy();
    }
    // Social cards have their own shelf on Home, not a tile.
    expect(within(tiles).queryByRole('button', { name: 'Social card' })).toBeNull();
    fireEvent.click(within(tiles).getByRole('button', { name: 'Meme video' }));
    expect(onCreateCustom).toHaveBeenCalledWith('video');
    fireEvent.click(within(tiles).getByRole('button', { name: 'Face swap' }));
    expect(onSelectTemplate).toHaveBeenCalledWith(expect.objectContaining({ editorMode: 'faceswap' }));
    fireEvent.click(within(tiles).getByRole('button', { name: 'GIF maker' }));
    expect(onOpenGifMaker).toHaveBeenCalled();
  });

  it('templateNumericId never returns NaN', () => {
    const ids = [{ id: 'imgflip-1' }, { id: 'giphy-abc', trendingScore: 3 }, { id: undefined }];
    for (const t of ids) {
      expect(Number.isNaN(templateNumericId(t))).toBe(false);
    }
  });

  it('renders studio feature containers and handles feature clicks', () => {
    const onSelectTemplate = vi.fn();
    const onCreateCustom = vi.fn();
    const onOpenAiGenerator = vi.fn();

    render(
      <TemplateDiscovery
        onSelectTemplate={onSelectTemplate}
        onCreateCustom={onCreateCustom}
        onOpenAiGenerator={onOpenAiGenerator}
      />
    );

    // Verify hero banner CTA and maker tiles render
    const hero = screen.getByRole('region', { name: 'Studio Features Showcase' });
    expect(within(hero).getByRole('button', { name: 'Create now' })).toBeTruthy();
    expect(within(hero).queryByRole('button', { name: 'Image' })).toBeNull();
    expect(within(hero).queryByRole('button', { name: 'Video' })).toBeNull();
    expect(within(hero).queryByRole('button', { name: 'AI' })).toBeNull();
    expect(within(hero).queryByRole('button', { name: 'Upload' })).toBeNull();
    expect(within(hero).queryByRole('button', { name: 'AI Captions' })).toBeNull();
    expect(within(hero).queryByRole('button', { name: 'Video and GIF' })).toBeNull();

    const makers = screen.getByRole('navigation', { name: 'Makers' });
    expect(within(makers).getByRole('button', { name: 'Stickers' })).toBeTruthy();
    expect(within(makers).getByRole('button', { name: 'Face swap' })).toBeTruthy();

    // Click Face swap
    fireEvent.click(within(makers).getByRole('button', { name: 'Face swap' }));
    expect(onSelectTemplate).toHaveBeenCalledWith(
      expect.objectContaining({ editorMode: 'faceswap' })
    );

    // Click Stickers
    fireEvent.click(within(makers).getByRole('button', { name: 'Stickers' }));
    expect(onSelectTemplate).toHaveBeenCalledWith(
      expect.objectContaining({ editorMode: 'sticker', canvasBgColor: 'transparent', defaultCaptions: [] })
    );

    // Click Create now falls back to custom image when onOpenCreator is omitted
    fireEvent.click(within(hero).getByRole('button', { name: 'Create now' }));
    expect(onCreateCustom).toHaveBeenCalledWith('image');

    // Click AI meme maker tile: opens the AI Meme maker on an image meme (not a social card)
    fireEvent.click(within(makers).getByRole('button', { name: 'AI meme' }));
    expect(onSelectTemplate).toHaveBeenLastCalledWith(expect.objectContaining({ editorMode: 'ai', aiPrompt: '' }));
    expect(onSelectTemplate.mock.lastCall[0].category).not.toBe('social');
    expect(onOpenAiGenerator).not.toHaveBeenCalled();
  });
});
