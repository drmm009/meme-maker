// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within, act } from '@testing-library/react';
import ClipsSheet from './ClipsSheet';

afterEach(cleanup);

const clip = (id: string, category: string) => ({
  id, name: id, category, videoUrl: `https://cdn.example/${id}.mp4`, thumbnailUrl: `https://cdn.example/${id}.webp`, durationMs: 3000,
});
const CLIPS = [clip('a', 'desi'), clip('b', 'desi'), clip('c', 'animals')];

describe('ClipsSheet', () => {
  it("shows a clip's own frame where its thumbnail can't be had", () => {
    render(<ClipsSheet onPick={vi.fn()} onClose={vi.fn()} clips={CLIPS} />);
    const card = within(screen.getByRole('dialog', { name: 'Clips' })).getAllByRole('button').find((b) => b.classList.contains('ie-card'))!;
    const img = card.querySelector('img')!;
    expect(card.querySelector('video')).toBeNull();
    fireEvent.error(img);
    const video = card.querySelector('video')!;
    expect(video.getAttribute('src')).toMatch(/\.mp4#t=0\.5$/);
    expect(card.querySelector('img')).toBeNull();
  });

  it('moves on when a picture neither loads nor fails, ending on a film mark rather than a shimmer', () => {
    vi.useFakeTimers();
    try {
      render(<ClipsSheet onPick={vi.fn()} onClose={vi.fn()} clips={CLIPS} />);
      const card = within(screen.getByRole('dialog', { name: 'Clips' })).getAllByRole('button').find((b) => b.classList.contains('ie-card'))!;
      const media = () => card.querySelector('.ie-browse-thumb')!;
      expect(media().classList.contains('is-loading')).toBe(true);
      act(() => { vi.advanceTimersByTime(5000); });
      expect(card.querySelector('img')).toBeNull();
      expect(card.querySelector('video')).not.toBeNull();
      act(() => { vi.advanceTimersByTime(8000); });
      expect(card.querySelector('video')).toBeNull();
      expect(media().classList.contains('is-failed')).toBe(true);
      expect(card.querySelector('.vt-clip-none')).not.toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('shelves the clips by category, the fullest first, under their names', () => {
    render(<ClipsSheet onPick={vi.fn()} onClose={vi.fn()} clips={CLIPS} />);
    const shelves = screen.getAllByRole('heading').map((h) => h.textContent);
    expect(shelves.indexOf('Bollywood Culture')).toBeGreaterThanOrEqual(0);
    expect(shelves.indexOf('Bollywood Culture')).toBeLessThan(shelves.indexOf('Animals'));
  });

  it('says so when there are no clips to show', () => {
    render(<ClipsSheet onPick={vi.fn()} onClose={vi.fn()} clips={[]} />);
    expect(screen.getByText('No clips right now')).toBeTruthy();
  });
});
