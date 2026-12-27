// @vitest-environment jsdom
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import TemplateGrid from './TemplateGrid';
import type { AppTemplate } from '../../app/appTemplate';

afterEach(cleanup);

const template = (id: string, name: string): AppTemplate => ({ id, name, imageUrl: `./images/${id}.webp`, width: 600, height: 400 });

function grid(over: Partial<Parameters<typeof TemplateGrid>[0]> = {}) {
  const props = {
    selectedTag: 'all',
    query: 'drake',
    templates: [template('a', 'Drake'), template('b', 'Drake Smile')],
    found: 2,
    favorites: ['b'],
    onToggleFavorite: vi.fn(),
    onSelectTemplate: vi.fn(),
    sentinelRef: createRef<HTMLDivElement>(),
    onMore: vi.fn(),
    onReset: vi.fn(),
    ...over,
  };
  render(<TemplateGrid {...props} />);
  return props;
}

describe('TemplateGrid', () => {
  it('says what was searched and how many it found, opens one, and goes back', () => {
    const props = grid();
    expect(screen.getByRole('heading', { name: 'Results for “drake”' })).toBeTruthy();
    expect(screen.getByText('2 templates')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remove Drake Smile from favorites' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Drake' }));
    expect(props.onSelectTemplate).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back to Featured' }));
    expect(props.onReset).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /^Load more/ })).toBeNull();
  });

  it('offers the rest while there are more', () => {
    const props = grid({ found: 40 });
    fireEvent.click(screen.getByRole('button', { name: 'Load more templates (38 remaining)' }));
    expect(props.onMore).toHaveBeenCalled();
    expect(props.sentinelRef.current).toBeTruthy();
  });

  it('says so when nothing is found, or starred', () => {
    grid({ query: 'zzz', templates: [], found: 0 });
    expect(screen.getByRole('heading', { name: 'No Meme Templates Found' })).toBeTruthy();
    expect(screen.getByText(/Nothing matches “zzz”/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Back to Featured' })).toBeTruthy();
    cleanup();
    grid({ query: '', selectedTag: 'favorites', templates: [], found: 0 });
    expect(screen.getByText('Tap the star on a template to keep it here.')).toBeTruthy();
  });
});
