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
  if (typeof window !== 'undefined') {
    window.__PAUSE_CAROUSEL__ = true;
  }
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

  it('renders hero actions and curated shelves without search bar', () => {
    render(<TemplateDiscovery onSelectTemplate={() => {}} onCreateCustom={() => {}} />);
    expect(screen.getAllByText(/swap your face/i).length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: /trending memes/i })).toBeTruthy();
    expect(screen.queryByPlaceholderText(/search templates/i)).toBeNull();
  }, 60000);

  it('shows each carousel slide with its own picture, and its first slide opens Explore', () => {
    const onNavigateExplore = vi.fn();
    const { container } = render(<TemplateDiscovery onSelectTemplate={() => {}} onCreateCustom={() => {}} onNavigateExplore={onNavigateExplore} />);
    // Six whole colour cards, and Face swap's cut-out character.
    const cards = [...container.querySelectorAll('.hero-slide-card')].map((img) => img.getAttribute('src'));
    expect(cards).toHaveLength(6);
    for (const src of cards) expect(src).toMatch(/images\/hero\/card-[a-z]+\.webp$/);
    expect([...container.querySelectorAll('.hero-slide-art')].map((img) => img.getAttribute('src'))).toEqual(['./images/hero/hero-faceswap.webp']);
    // No meme photos behind the slides any more.
    expect(container.querySelector('.hero-slide-pic')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Explore Templates' }));
    expect(onNavigateExplore).toHaveBeenLastCalledWith('all');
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

    // Verify all 6 feature containers render
    expect(screen.getByRole('button', { name: 'Generate Stickers' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Face Swap' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create Viral Video' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /start creating/i })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Upload' }).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Social Cards' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'AI Punchlines' })).toBeTruthy();

    // Click Face Swap
    fireEvent.click(screen.getByRole('button', { name: 'Face Swap' }));
    expect(onSelectTemplate).toHaveBeenCalledWith(
      expect.objectContaining({ editorMode: 'faceswap' })
    );

    // Click Generate Stickers
    fireEvent.click(screen.getByRole('button', { name: 'Generate Stickers' }));
    expect(onSelectTemplate).toHaveBeenCalledWith(
      expect.objectContaining({ editorMode: 'sticker', canvasBgColor: 'transparent', defaultCaptions: [] })
    );

    // Click Video Trimming
    fireEvent.click(screen.getByRole('button', { name: 'Create Viral Video' }));
    expect(onCreateCustom).toHaveBeenCalledWith('video');

    // Click Create Now
    fireEvent.click(screen.getByRole('button', { name: /start creating/i }));
    expect(onCreateCustom).toHaveBeenCalledWith('image');

    // Click AI Punchlines: the AI Meme maker, on an image meme (not a social card)
    fireEvent.click(screen.getByRole('button', { name: 'AI Punchlines' }));
    expect(onSelectTemplate).toHaveBeenLastCalledWith(expect.objectContaining({ editorMode: 'ai', aiPrompt: '' }));
    expect(onSelectTemplate.mock.lastCall[0].category).not.toBe('social');
    expect(onOpenAiGenerator).not.toHaveBeenCalled();
  });
});
