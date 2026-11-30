// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import HomeTools from './HomeTools';

afterEach(() => {
  cleanup();
});

describe('HomeTools', () => {
  it('renders the makers as cards in the order they are laid out, each with its cut-out, name and a line about it', () => {
    render(<HomeTools onAction={vi.fn()} />);
    const nav = screen.getByRole('navigation', { name: 'Makers' });
    const cards = within(nav).getAllByRole('button');
    expect(cards.map((b) => b.getAttribute('aria-label'))).toEqual(['Meme video', 'Face swap', 'AI meme', 'GIF maker', 'Stickers']);
    for (const card of cards) {
      // One of MemeLime's cartoon characters (public/images/makers), not a photo of a real person.
      expect(card.querySelector('.hh-tool-art img')?.getAttribute('src')).toMatch(/images\/makers\/cast-\w+\.webp$/);
      expect(card.querySelector('.hh-tool-go svg')).toBeTruthy();
      // The line about the maker is its description, read after its name.
      const about = document.getElementById(card.getAttribute('aria-describedby') || '');
      expect(about?.textContent?.length).toBeGreaterThan(8);
    }
    expect(within(nav).getByText('Cut out a photo in one tap')).toBeTruthy();
    // The big card's name in two parts, the second in its colour.
    expect(cards[0].querySelector('.hh-tool-label em')?.textContent).toBe('Video');
  });

  it('has a heading in the shelves\' style above the cards', () => {
    render(<HomeTools onAction={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Make your own' })).toBeTruthy();
  });

  it('invokes onAction with correct action key on click', () => {
    const onAction = vi.fn();
    render(<HomeTools onAction={onAction} />);
    const pairs: [string, string][] = [['Meme video', 'video'], ['Stickers', 'stickers'], ['Face swap', 'faceswap'], ['AI meme', 'ai'], ['GIF maker', 'gif']];
    for (const [name, action] of pairs) {
      fireEvent.click(screen.getByRole('button', { name }));
      expect(onAction).toHaveBeenCalledWith(action);
    }
  });
});
