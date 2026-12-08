// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import MemeIdeas from './MemeIdeas';
import { MEME_IDEAS } from '../data/memeIdeas';

beforeEach(() => localStorage.clear());
afterEach(() => cleanup());

const FIRST = 'Writing unit tests at 3 AM';
const search = (value) => fireEvent.change(screen.getByPlaceholderText(/Search ideas/i), { target: { value } });

describe('MemeIdeas', () => {
  it('shows our memes with their captions, and no made-up people, likes or times', () => {
    const { container } = render(<MemeIdeas />);
    expect(screen.getByRole('heading', { name: 'Ideas' })).toBeDefined();
    expect(screen.getByText(/made by MemeLime/)).toBeDefined();
    expect(screen.getAllByRole('article')).toHaveLength(MEME_IDEAS.length);
    const idea = screen.getByRole('article', { name: FIRST });
    expect(within(idea).getByText('Testing code before deploying to production')).toBeDefined();
    expect(within(idea).getAllByRole('button').map((b) => b.textContent)).toEqual(['', 'Remix']);
    expect(container.textContent).not.toMatch(/\d+[mhd] ago|creators/i);
    for (const i of MEME_IDEAS) expect(Object.keys(i)).not.toEqual(expect.arrayContaining(['likes']));
  });

  it('picks a topic', () => {
    render(<MemeIdeas />);
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['All', 'Work', 'Desi', 'Life']);
    for (const topic of ['work', 'desi', 'life']) {
      fireEvent.click(screen.getByRole('tab', { name: new RegExp(topic, 'i') }));
      const want = MEME_IDEAS.filter((i) => i.topic === topic).map((i) => i.title);
      expect(want.length).toBeGreaterThan(2);
      expect(screen.getAllByRole('article').map((a) => a.getAttribute('aria-label'))).toEqual(want);
    }
  });

  it('searches titles, captions and #tags, with a way back from nothing', () => {
    render(<MemeIdeas />);
    search('#developer');
    expect(screen.getByRole('article', { name: FIRST })).toBeDefined();
    search('place-items');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    search('zzzz-nothing');
    expect(screen.getByText('No ideas found')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Show all ideas' }));
    expect(screen.getAllByRole('article')).toHaveLength(MEME_IDEAS.length);
  });

  it('remembers a like, and a double-tap likes too', () => {
    render(<MemeIdeas />);
    const idea = screen.getByRole('article', { name: FIRST });
    fireEvent.click(within(idea).getByRole('button', { name: 'Like' }));
    expect(within(idea).getByRole('button', { name: 'Unlike' })).toBeDefined();
    expect(JSON.parse(localStorage.getItem('meme_liked_posts'))).toContain('post-1');
    const other = screen.getByRole('article', { name: 'When the AI writes better jokes than you' });
    fireEvent.doubleClick(within(other).getByRole('img'));
    expect(within(other).getByRole('button', { name: 'Unlike' })).toBeDefined();
  });

  it('remixes', () => {
    const onRemix = vi.fn();
    render(<MemeIdeas onRemix={onRemix} />);
    fireEvent.click(screen.getByRole('button', { name: `Remix ${FIRST}` }));
    expect(onRemix).toHaveBeenCalledWith(expect.objectContaining({ id: 'post-1' }));
  });
});
