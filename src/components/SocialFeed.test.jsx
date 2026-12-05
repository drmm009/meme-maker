// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import SocialFeed from './SocialFeed';

beforeEach(() => localStorage.clear());
afterEach(() => cleanup());

describe('SocialFeed', () => {
  it('shows the title, search, filters, creators and posts with their captions', () => {
    render(<SocialFeed onRemixMeme={() => {}} />);
    expect(screen.getByRole('heading', { name: 'Social' })).toBeDefined();
    expect(screen.getByPlaceholderText(/Search memes/i)).toBeDefined();
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['For you', 'Trending', 'Hot']);
    expect(screen.queryByText(/Fresh memes/)).toBeNull();
    const creators = screen.getByRole('region', { name: 'Top creators of the day' });
    expect(within(creators).getByRole('heading', { name: 'Top creators of the day' })).toBeDefined();
    expect(screen.getByRole('button', { name: /^Open sepioking’s profile/ })).toBeDefined();
    // Twenty-two posts by seven creators, three or four each.
    expect(screen.getAllByRole('article').length).toBe(22);
    expect(screen.getByRole('button', { name: /^Open shawerma114’s profile/ })).toBeDefined();
    const post = screen.getByRole('article', { name: 'Writing unit tests at 3 AM' });
    expect(within(post).getByText('Testing code before deploying to production')).toBeDefined();
    expect(within(post).getByRole('button', { name: 'Remix Writing unit tests at 3 AM' }).textContent).toBe('Remix');
    expect(within(post).queryByRole('button', { name: 'Copy link' })).toBeNull();
    expect(within(post).getByRole('button', { name: 'Download' })).toBeDefined();
  });

  it('picks the feed from the switch at the top right', () => {
    render(<SocialFeed onRemixMeme={() => {}} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Hot' }));
    expect(screen.getByRole('tab', { name: 'Hot' }).getAttribute('aria-selected')).toBe('true');
    const shown = screen.getAllByRole('article').map((a) => a.getAttribute('aria-label'));
    expect(shown).toContain('Aura farming in every meeting');
    expect(shown).not.toContain('Writing unit tests at 3 AM');
  });

  it('filters posts by search, a #tag included', () => {
    render(<SocialFeed onRemixMeme={() => {}} />);
    fireEvent.change(screen.getByPlaceholderText(/Search memes/i), { target: { value: 'CSS centered div' } });
    expect(screen.getByRole('article', { name: 'Modern CSS centered div expectation vs reality' })).toBeDefined();
    expect(screen.queryByRole('article', { name: 'Writing unit tests at 3 AM' })).toBeNull();

    fireEvent.change(screen.getByPlaceholderText(/Search memes/i), { target: { value: '#developer' } });
    expect(screen.getByRole('article', { name: 'Writing unit tests at 3 AM' })).toBeDefined();
  });

  it('shows no title, hashtags or More button on a post', () => {
    render(<SocialFeed onRemixMeme={() => {}} />);
    const post = screen.getByRole('article', { name: 'Writing unit tests at 3 AM' });
    expect(within(post).queryByRole('heading')).toBeNull();
    expect(within(post).queryByRole('button', { name: /^#/ })).toBeNull();
    expect(within(post).queryByRole('button', { name: /^More/ })).toBeNull();
    // The creator's badge (PRO) is on their profile, not on the post.
    expect(within(post).getByText('sepioking')).toBeDefined();
    expect(within(post).queryByText('PRO')).toBeNull();
  });

  it('opens a creator\'s profile: counts, their memes, and only theirs in the feed', () => {
    render(<SocialFeed onRemixMeme={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /^Open meghnaaa_07’s profile/ }));
    const sheet = screen.getByRole('dialog', { name: 'meghnaaa_07’s profile' });
    // A creator who goes by their username has no second @line.
    expect(within(sheet).queryByText('@meghnaaa_07')).toBeNull();
    expect(within(sheet).getByText('TOP CREATOR')).toBeDefined();
    expect(within(sheet).getByText('Memes').nextElementSibling.textContent).toBe('4');
    const grid = within(sheet).getByRole('list', { name: 'Memes by meghnaaa_07' });
    expect(within(grid).getAllByRole('listitem')).toHaveLength(4);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Show only meghnaaa_07’s memes' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    const shown = screen.getAllByRole('article').map((a) => a.getAttribute('aria-label'));
    expect(shown).toHaveLength(4);
    expect(shown).toContain('When the AI writes better jokes than you');
    fireEvent.click(screen.getByRole('button', { name: 'Show all' }));
    expect(screen.getAllByRole('article').length).toBe(22);
  });

  it('rings creators with new memes until their profile is opened, and remembers it', () => {
    render(<SocialFeed onRemixMeme={() => {}} />);
    const queen = () => screen.getByRole('button', { name: /^Open meghnaaa_07’s profile/ });
    expect(queen().getAttribute('aria-label')).toBe('Open meghnaaa_07’s profile, new memes');
    expect(queen().hasAttribute('data-new')).toBe(true);
    fireEvent.click(queen());
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(queen().hasAttribute('data-new')).toBe(false);
    expect(JSON.parse(localStorage.getItem('meme_seen_creators'))).toEqual(['meghnaaa_07']);
    // A username shows as it is, on one line.
    const name = screen.getByRole('button', { name: /^Open inmyelement2’s profile/ }).querySelector('.sf-creator-name');
    expect(name.textContent).toBe('inmyelement2');

    cleanup();
    render(<SocialFeed onRemixMeme={() => {}} />);
    expect(queen().hasAttribute('data-new')).toBe(false);
  });

  it('goes from a meme in a profile to that post in the feed, and closes on Escape', () => {
    render(<SocialFeed onRemixMeme={() => {}} />);
    fireEvent.change(screen.getByPlaceholderText(/Search memes/i), { target: { value: 'css' } });
    fireEvent.click(screen.getByRole('button', { name: /^Open meghnaaa_07’s profile/ }));
    fireEvent.click(screen.getByRole('listitem', { name: 'My cat when I hug the dog' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    // The search is cleared so the post is there, glowing for a moment.
    const post = screen.getByRole('article', { name: 'My cat when I hug the dog' });
    expect(post.className).toContain('is-spotlit');

    fireEvent.click(screen.getByRole('button', { name: /^Open sepioking’s profile/ }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('likes a post, remembers it, and double-tap likes too', () => {
    render(<SocialFeed onRemixMeme={() => {}} />);
    const post = screen.getByRole('article', { name: 'Writing unit tests at 3 AM' });
    fireEvent.click(within(post).getByRole('button', { name: 'Like' }));
    expect(within(post).getByRole('button', { name: 'Unlike' }).textContent).toBe('343');
    expect(JSON.parse(localStorage.getItem('meme_liked_posts'))).toContain('post-1');

    const other = screen.getByRole('article', { name: 'When the AI writes better jokes than you' });
    fireEvent.doubleClick(within(other).getByRole('img'));
    expect(within(other).getByRole('button', { name: 'Unlike' })).toBeDefined();
  });

  it('shows an empty state with a reset', () => {
    render(<SocialFeed onRemixMeme={() => {}} />);
    fireEvent.change(screen.getByPlaceholderText(/Search memes/i), { target: { value: 'zzzz-nothing' } });
    expect(screen.getByText('No memes found')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getAllByRole('article').length).toBeGreaterThan(1);
  });

  it('triggers onRemixMeme when Remix is clicked', () => {
    const handleRemix = vi.fn();
    render(<SocialFeed onRemixMeme={handleRemix} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remix Writing unit tests at 3 AM' }));
    expect(handleRemix).toHaveBeenCalledWith(expect.objectContaining({ id: 'post-1' }));
  });
});
