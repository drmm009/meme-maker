// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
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

  it('renders search bar, category chips, hero CTA and curated shelves', () => {
    const onNavigateExplore = vi.fn();
    render(<TemplateDiscovery onSelectTemplate={() => {}} onCreateCustom={() => {}} onNavigateExplore={onNavigateExplore} />);
    expect(screen.getByPlaceholderText(/search memes, templates/i)).toBeTruthy();
    expect(screen.getByText(/100% free app/i)).toBeTruthy();
    expect(screen.getByText(/your next/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start creating' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /trending memes/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /desi/i }));
    expect(onNavigateExplore).toHaveBeenLastCalledWith('desi');
  }, 60000);

  it('filters templates live when typing in the Home search bar', () => {
    render(<TemplateDiscovery onSelectTemplate={() => {}} onCreateCustom={() => {}} />);
    const input = screen.getByPlaceholderText(/search memes, templates/i);
    fireEvent.change(input, { target: { value: 'drake' } });
    expect(screen.getByRole('button', { name: /back to featured/i })).toBeTruthy();
  });

  it('renders the full-width hero banner with looping cast art and Start creating CTA', () => {
    const onOpenCreator = vi.fn();
    const { container } = render(
      <TemplateDiscovery onSelectTemplate={() => {}} onCreateCustom={() => {}} onOpenCreator={onOpenCreator} />
    );
    expect(container.querySelector('.hb-bento')).toBeTruthy();
    expect(container.querySelector('.hb-main')).toBeTruthy();
    expect(container.querySelector('.hb-side')).toBeNull();
    expect(container.querySelector('.hb-tile--ai')).toBeNull();
    expect(container.querySelector('.hb-tile--video')).toBeNull();
    expect(container.querySelector('.hb-main-art img')?.getAttribute('src')).toBe('./images/hero/bento-cat.webp');
    const castSrcs = Array.from(container.querySelectorAll('.hb-main-art img')).map((img) => img.getAttribute('src'));
    expect(castSrcs).toEqual(['./images/hero/bento-cat.webp', './images/hero/bento-doge.webp']);
    const castTags = Array.from(container.querySelectorAll('.hb-cast-tag')).map((el) => el.textContent?.trim());
    expect(castTags).toEqual(['😎 Deal with it', '✨ Much wow']);
    fireEvent.click(screen.getByRole('button', { name: 'Start creating' }));
    expect(onOpenCreator).toHaveBeenCalledTimes(1);
  });

  it('renders the blur-swirl template universe card and opens Explore on click', () => {
    const onNavigateExplore = vi.fn();
    const { container } = render(
      <TemplateDiscovery onSelectTemplate={() => {}} onCreateCustom={() => {}} onNavigateExplore={onNavigateExplore} />
    );
    expect(container.querySelectorAll('.ts-swirl-card .ts-tile').length).toBe(14);
    const universe = screen.getByRole('region', { name: 'Meme Templates Universe' });
    fireEvent.click(within(universe).getByRole('button', { name: 'Explore' }));
    expect(onNavigateExplore).toHaveBeenLastCalledWith('all');
  });

  it('renders all 6 motion showcase cards and triggers their studio actions', () => {
    const onSelectTemplate = vi.fn();
    const onCreateCustom = vi.fn();
    const onNavigateExplore = vi.fn();
    const onNavigateSocial = vi.fn();
    const { container } = render(
      <TemplateDiscovery
        onSelectTemplate={onSelectTemplate}
        onCreateCustom={onCreateCustom}
        onNavigateExplore={onNavigateExplore}
        onNavigateSocial={onNavigateSocial}
      />
    );
    const showcases = screen.getByRole('region', { name: 'Featured Studio Showcases' });
    expect(container.querySelector('.ms-card--deck')).toBeTruthy();
    expect(container.querySelector('.ms-card--ticker')).toBeTruthy();
    expect(container.querySelector('.ms-card--typewriter')).toBeTruthy();
    expect(container.querySelector('.ms-card--stickers')).toBeTruthy();
    expect(container.querySelector('.ms-card--wipe')).toBeTruthy();
    expect(container.querySelector('.ms-card--social')).toBeTruthy();

    fireEvent.click(within(showcases).getByRole('button', { name: 'Open Trending Deck' }));
    expect(onNavigateExplore).toHaveBeenLastCalledWith('trending');

    fireEvent.click(within(showcases).getByRole('button', { name: 'Browse Archive' }));
    expect(onNavigateExplore).toHaveBeenLastCalledWith('all');

    fireEvent.click(within(showcases).getByRole('button', { name: 'Generate with AI' }));
    expect(onSelectTemplate).toHaveBeenLastCalledWith(expect.objectContaining({ editorMode: 'ai' }));

    fireEvent.click(within(showcases).getByRole('button', { name: 'Open Sticker Studio' }));
    expect(onSelectTemplate).toHaveBeenLastCalledWith(expect.objectContaining({ editorMode: 'sticker' }));

    fireEvent.click(within(showcases).getByRole('button', { name: 'Try Video & FX' }));
    expect(onCreateCustom).toHaveBeenLastCalledWith('video');

    fireEvent.click(within(showcases).getByRole('button', { name: 'Explore Social Feed' }));
    expect(onNavigateSocial).toHaveBeenCalledTimes(1);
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
    expect(within(hero).getByRole('button', { name: 'Start creating' })).toBeTruthy();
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

    // Click Start creating falls back to custom image when onOpenCreator is omitted
    fireEvent.click(within(hero).getByRole('button', { name: 'Start creating' }));
    expect(onCreateCustom).toHaveBeenCalledWith('image');

    // Click AI meme maker tile: opens the AI Meme maker on an image meme (not a social card)
    fireEvent.click(within(makers).getByRole('button', { name: 'AI meme' }));
    expect(onSelectTemplate).toHaveBeenLastCalledWith(expect.objectContaining({ editorMode: 'ai', aiPrompt: '' }));
    expect(onSelectTemplate.mock.lastCall[0].category).not.toBe('social');
    expect(onOpenAiGenerator).not.toHaveBeenCalled();
  });
});
