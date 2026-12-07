// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import HomeTools from './HomeTools';
import { fanOffset } from './makerFan';
import { desktopScreen } from '../ui/desktopScreen.testing';

afterEach(() => {
  cleanup();
});

describe('HomeTools', () => {
  it('renders the makers as cards in the order they are laid out, each a stage with its object, a name and a line about it', () => {
    render(<HomeTools onAction={vi.fn()} />);
    const nav = screen.getByRole('navigation', { name: 'Makers' });
    const cards = within(nav).getAllByRole('button');
    expect(cards.map((b) => b.getAttribute('aria-label'))).toEqual(['Meme video', 'Face swap', 'AI meme', 'GIF maker', 'Stickers']);
    for (const card of cards) {
      // Decoration, hidden from screen readers; any picture is one of the app's own templates.
      const stage = card.querySelector('.mf-stage');
      expect(stage?.getAttribute('aria-hidden')).toBe('true');
      expect(stage?.querySelector('.mo')).toBeTruthy();
      for (const pic of card.querySelectorAll('img, image')) {
        expect(pic.getAttribute('src') ?? pic.getAttribute('href')).toMatch(/^\.\/images\/[^/]+$/);
      }
      // The line about the maker is its description, read after its name.
      const about = document.getElementById(card.getAttribute('aria-describedby') || '');
      expect(about?.textContent?.length).toBeGreaterThan(8);
    }
    expect(within(nav).getByText('Cut out any photo')).toBeTruthy();
    // Each line about a maker is short enough for one line on a phone's card.
    for (const card of cards) {
      expect(document.getElementById(card.getAttribute('aria-describedby') || '')?.textContent?.length).toBeLessThanOrEqual(19);
    }
  });

  it('gives each maker its own object, made of real memes', () => {
    const { container } = render(<HomeTools onAction={vi.fn()} />);
    // A clip on screen with its caption and length, over the editor's timeline: clips, trim, playhead.
    expect(container.querySelector('.mf-card--video .mo-vid-screen img')).toBeTruthy();
    expect(container.querySelector('.mf-card--video .mo-vid-cap')?.textContent).toBe('WHEN WIFI DROPS MID-GAME');
    expect(container.querySelector('.mf-card--video .mo-vid-time')?.textContent).toBe('0:07');
    expect(container.querySelectorAll('.mf-card--video .mo-vid-track .mo-vid-clip img')).toHaveLength(3);
    expect(container.querySelector('.mf-card--video .mo-vid-track .mo-vid-trim')).toBeTruthy();
    expect(container.querySelector('.mf-card--video .mo-vid-track .mo-vid-head')).toBeTruthy();
    // A template before and after: the after one is the template with another face swapped in,
    // spreading over the template itself.
    const before = container.querySelector('.mf-card--faceswap .mo-fs-before img');
    const after = container.querySelectorAll('.mf-card--faceswap .mo-fs-after img');
    expect(after).toHaveLength(2);
    expect(after[0].getAttribute('src')).toBe(before?.getAttribute('src'));
    expect(after[1].classList.contains('mo-fs-swapped')).toBe(true);
    expect(after[1].getAttribute('src')).toBe('./images/faceswap-drake-after.webp');
    // An idea in, a caption out, on a template.
    expect(container.querySelector('.mf-card--ai .mo-ai-text')?.textContent).toBe('monday mood');
    expect(container.querySelector('.mf-card--ai .mo-ai-meme img')).toBeTruthy();
    expect(container.querySelector('.mf-card--ai .mo-ai-cap')?.textContent).toBe('ME AT 9:01 AM ON A MONDAY');
    // The frames of a clip fanned behind the GIF they make, which wears a GIF tag and a progress bar.
    expect(container.querySelectorAll('.mf-card--gif .mo-gif-back img')).toHaveLength(2);
    expect(container.querySelector('.mf-card--gif .mo-gif-front .mo-gif-tag')?.textContent).toBe('GIF');
    expect(container.querySelector('.mf-card--gif .mo-gif-front .mo-gif-bar')).toBeTruthy();
    // A sticker sheet: a template's head peeled off as a die-cut sticker, its slot the same cut, so it fits.
    const slot = container.querySelector('.mf-card--stickers .mo-stk-sheet svg.mo-stk-slot path');
    const cut = container.querySelector('.mf-card--stickers svg.mo-stk-head clipPath path');
    expect(cut?.getAttribute('d')).toBeTruthy();
    expect(cut?.getAttribute('d')).toBe(slot?.getAttribute('d'));
    expect(container.querySelector('.mf-card--stickers svg.mo-stk-head path.mo-stk-edge')).toBeTruthy();
    expect(container.querySelector('.mf-card--stickers svg.mo-stk-head image')?.getAttribute('href')).toBe('./images/arjun-kapoor-angry-1024x1018.webp');
    expect(container.querySelector('.mf-card--stickers .mo-stk-word')?.textContent).toBe('NO COMMENT');
  });

  it('marks the front card, the one a tap opens, with an arrow', () => {
    render(<HomeTools onAction={vi.fn()} />);
    const front = screen.getByRole('button', { name: 'Meme video' });
    expect(front.classList.contains('is-front')).toBe(true);
    expect(front.querySelector('.mf-go[aria-hidden="true"] svg')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Face swap' }).classList.contains('is-front')).toBe(false);
  });

  it('has no heading of its own, the section named for screen readers', () => {
    render(<HomeTools onAction={vi.fn()} />);
    expect(screen.queryByRole('heading', { name: 'Make your own' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Make your own' })).toBeTruthy();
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

describe('HomeTools on a desktop', () => {
  it('is a plain row: one click with the mouse opens any maker', () => {
    const phone = desktopScreen();
    try {
      const onAction = vi.fn();
      render(<HomeTools onAction={onAction} />);
      fireEvent.click(screen.getByRole('button', { name: 'Stickers' }), { detail: 1 });
      expect(onAction).toHaveBeenCalledWith('stickers');
    } finally {
      phone();
    }
  });
});

describe('HomeTools fan', () => {
  const offsets = () => Object.fromEntries(Array.from(document.querySelectorAll('.mf-card')).map((c) => [c.getAttribute('aria-label'), Number(c.getAttribute('data-offset'))]));

  it('places the cards round a ring, two either side of the front', () => {
    expect([0, 1, 2, 3, 4].map((i) => fanOffset(i, 0))).toEqual([0, 1, 2, -2, -1]);
    expect([0, 1, 2, 3, 4].map((i) => fanOffset(i, 3))).toEqual([2, -2, -1, 0, 1]);
  });

  it('starts with Meme video at the front, Face swap and AI meme to its right, Stickers and GIF maker to its left', () => {
    render(<HomeTools onAction={vi.fn()} />);
    expect(offsets()).toEqual({ 'Meme video': 0, 'Face swap': 1, 'AI meme': 2, 'GIF maker': -2, Stickers: -1 });
  });

  it('brings a tapped side card to the front, and opens the front card', () => {
    const onAction = vi.fn();
    render(<HomeTools onAction={onAction} />);
    const ai = screen.getByRole('button', { name: 'AI meme' });
    fireEvent.click(ai, { detail: 1 });
    expect(onAction).not.toHaveBeenCalled();
    expect(offsets()['AI meme']).toBe(0);
    expect(offsets()['Meme video']).toBe(-2);
    fireEvent.click(ai, { detail: 1 });
    expect(onAction).toHaveBeenCalledWith('ai');
  });

  it('opens a side card at once from the keyboard or a screen reader (a click with no pointer)', () => {
    const onAction = vi.fn();
    render(<HomeTools onAction={onAction} />);
    fireEvent.click(screen.getByRole('button', { name: 'Stickers' }), { detail: 0 });
    expect(onAction).toHaveBeenCalledWith('stickers');
  });

  it('turns with the arrow keys and with a swipe, but a swipe opens nothing', () => {
    const onAction = vi.fn();
    render(<HomeTools onAction={onAction} />);
    const nav = screen.getByRole('navigation', { name: 'Makers' });
    fireEvent.keyDown(nav, { key: 'ArrowRight' });
    expect(offsets()['Face swap']).toBe(0);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Face swap');
    fireEvent.keyDown(nav, { key: 'ArrowLeft' });
    fireEvent.keyDown(nav, { key: 'ArrowLeft' });
    expect(offsets().Stickers).toBe(0);
    const front = screen.getByRole('button', { name: 'Stickers' });
    fireEvent.pointerDown(front, { clientX: 200, clientY: 100 });
    fireEvent.pointerUp(front, { clientX: 120, clientY: 104 });
    fireEvent.click(front, { detail: 1 });
    expect(offsets()['Meme video']).toBe(0);
    expect(onAction).not.toHaveBeenCalled();
  });

  it('jumps, rather than sweeps across the fan, a card that wraps round the ring', () => {
    render(<HomeTools onAction={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Face swap' }), { detail: 1 });
    // GIF maker goes from the far left to the far right.
    expect(screen.getByRole('button', { name: 'GIF maker' }).classList.contains('is-jump')).toBe(true);
    expect(screen.getByRole('button', { name: 'AI meme' }).classList.contains('is-jump')).toBe(false);
  });
});

describe('HomeTools motion', () => {
  it('rests in the finished pose until the front card plays, then replays on mouse hover', () => {
    const { container } = render(<HomeTools onAction={vi.fn()} />);
    // No IntersectionObserver here, so nothing has come on screen yet.
    expect(container.querySelector('.mf-stage.is-play')).toBeNull();
    const video = screen.getByRole('button', { name: 'Meme video' });
    fireEvent.pointerEnter(video, { pointerType: 'mouse' });
    expect(video.querySelector('.mf-stage.is-play')).toBeTruthy();
    // A side card stays at rest.
    const gif = screen.getByRole('button', { name: 'GIF maker' });
    fireEvent.pointerEnter(gif, { pointerType: 'mouse' });
    expect(gif.querySelector('.mf-stage.is-play')).toBeNull();
  });

  it('never plays when motion is reduced', () => {
    document.documentElement.classList.add('no-glass');
    try {
      render(<HomeTools onAction={vi.fn()} />);
      const video = screen.getByRole('button', { name: 'Meme video' });
      fireEvent.pointerEnter(video, { pointerType: 'mouse' });
      expect(video.querySelector('.mf-stage.is-play')).toBeNull();
    } finally {
      document.documentElement.classList.remove('no-glass');
    }
  });
});
