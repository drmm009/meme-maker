// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TemplateShelf, { TemplateCard } from './TemplateShelf';

const shelf = (templates: { id: string; name: string }[]) => (
  <TemplateShelf
    title="Trending Memes"
    subtitle="Our top picks"
    templates={templates}
    ranked
    favorites={[]}
    onToggleFavorite={() => {}}
    onSeeAll={() => {}}
  />
);

describe('TemplateShelf', () => {
  afterEach(cleanup);

  it('shows each place as a big chart numeral, highlighting #1', () => {
    const { container } = render(shelf([{ id: 'a', name: 'Drake' }, { id: 'b', name: 'Two Buttons' }]));
    const ranks = [...container.querySelectorAll('.ex-rank')];
    expect(ranks.map((el) => el.textContent)).toEqual(['1', '2']);
    expect(ranks[0].classList.contains('ex-rank--top')).toBe(true);
    expect(ranks[1].classList.contains('ex-rank--top')).toBe(false);
    expect(screen.getByText('Number 1:')).toBeTruthy();
  });

  it('goes back to the first card when a new list puts another card first', () => {
    const { container, rerender } = render(shelf([{ id: 'a', name: 'Drake' }, { id: 'b', name: 'Two Buttons' }]));
    const row = container.querySelector<HTMLElement>('.ex-shelf')!;
    row.scrollLeft = 162;
    rerender(shelf([{ id: 'c', name: 'Anupama' }, { id: 'a', name: 'Drake' }, { id: 'b', name: 'Two Buttons' }]));
    expect(row.scrollLeft).toBe(0);
  });

  it('leaves the row where the user put it while the first card stays', () => {
    const { container, rerender } = render(shelf([{ id: 'a', name: 'Drake' }]));
    const row = container.querySelector<HTMLElement>('.ex-shelf')!;
    row.scrollLeft = 162;
    rerender(shelf([{ id: 'a', name: 'Drake' }, { id: 'b', name: 'Two Buttons' }]));
    expect(row.scrollLeft).toBe(162);
  });

  it('shows a finished meme with its words where they go, to remix, not to star', () => {
    const remix = {
      id: 'm', title: 'Gym day one', imageUrl: './gym.webp', tags: [], focus: '78% 50%',
      captions: [{ text: 'Day 1 at the gym', y: 0.1 }, { text: 'Like it’s day 300', y: 0.86 }],
    };
    const card = { id: 'remix-m', name: remix.title, imageUrl: remix.imageUrl, remix };
    const onSelectTemplate = vi.fn();
    const { container } = render(<TemplateCard template={card} isFavorite={false} onToggleFavorite={() => {}} onSelectTemplate={onSelectTemplate} />);
    const captions = [...container.querySelectorAll<HTMLElement>('.ex-card-caption')];
    expect(captions.map((c) => [c.textContent, c.style.getPropertyValue('--y')])).toEqual([['Day 1 at the gym', '0.1'], ['Like it’s day 300', '0.86']]);
    expect(container.querySelector<HTMLElement>('img')!.style.objectPosition).toBe('78% 50%');
    // The card is its only button, and says the whole joke.
    expect(screen.getAllByRole('button')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Remix Gym day one: Day 1 at the gym Like it’s day 300' }));
    expect(onSelectTemplate).toHaveBeenCalledWith(card);
  });
});
