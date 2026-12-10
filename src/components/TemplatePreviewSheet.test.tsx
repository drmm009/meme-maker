// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import TemplatePreviewSheet from './TemplatePreviewSheet';

afterEach(() => {
  cleanup();
  localStorage.removeItem('meme_favorite_templates');
});

const drake = { id: '91998305', name: 'Drake Blank', category: 'comparison', imageUrl: 'https://i.imgflip.com/1iruch.jpg', trendingScore: 6 };
const buttons = { id: '87743020', name: 'Two Buttons', category: 'comparison', imageUrl: 'https://i.imgflip.com/1g8my4.jpg', trendingScore: 90 };
const kid = { id: 'success-kid', name: 'Success Kid', category: 'reaction', imageUrl: './images/kid.jpg' };

function renderSheet(template: Record<string, unknown> & { id: string } | null = drake) {
  const props = { onClose: vi.fn(), onOpen: vi.fn(), onPreview: vi.fn() };
  render(<TemplatePreviewSheet template={template} templates={[drake, buttons, kid]} {...props} />);
  return props;
}

describe('TemplatePreviewSheet', () => {
  it('shows nothing without a template', () => {
    renderSheet(null);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows the template, its category, and opens the editor on it from Edit', () => {
    const { onOpen } = renderSheet();
    const sheet = screen.getByRole('dialog', { name: 'Drake Blank' });
    expect(within(sheet).getByRole('img', { name: 'Drake Blank' })).toBeTruthy();
    expect(within(sheet).getByText('Comparison & VS')).toBeTruthy();
    const edit = within(sheet).getByRole('button', { name: 'Edit this meme' });
    expect(document.activeElement).toBe(edit);
    fireEvent.click(edit);
    expect(onOpen).toHaveBeenCalledWith(drake);
  });

  it('opens a photo meme in the AI and Face swap makers', () => {
    const { onOpen } = renderSheet();
    const makers = screen.getByRole('group', { name: 'Or start with' });
    fireEvent.click(within(makers).getByRole('button', { name: 'AI captions' }));
    expect(onOpen).toHaveBeenLastCalledWith(expect.objectContaining({ id: drake.id, editorMode: 'ai', imageUrl: drake.imageUrl }));
    fireEvent.click(within(makers).getByRole('button', { name: 'Face swap' }));
    expect(onOpen).toHaveBeenLastCalledWith({ ...drake, editorMode: 'faceswap' });
  });

  it('offers no makers on a video, and edits it as a video', () => {
    const { onOpen } = renderSheet({ id: 'clip-1', name: 'Clip', type: 'video', videoUrl: 'clip.mp4', thumbnailUrl: 'clip.jpg' });
    expect(screen.queryByRole('group', { name: 'Or start with' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Edit this video' }));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 'clip-1' }));
  });

  it('shows similar templates from its category, and a tap shows that one', () => {
    const { onPreview } = renderSheet();
    const similar = screen.getByRole('region', { name: 'Similar templates' });
    const cards = within(similar).getAllByRole('button');
    expect(cards.map((c) => c.textContent)).toEqual(['Two Buttons']);
    fireEvent.click(cards[0]);
    expect(onPreview).toHaveBeenCalledWith(buttons);
  });

  it('stars it into My Favorites', () => {
    renderSheet();
    fireEvent.click(screen.getByRole('button', { name: 'Add to My Favorites' }));
    expect(JSON.parse(localStorage.getItem('meme_favorite_templates') || '[]')).toEqual(['91998305']);
    expect(screen.getByRole('button', { name: 'Remove from My Favorites' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('closes from its close button, Escape, or a tap outside it', () => {
    const { onClose } = renderSheet();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(screen.getByRole('dialog').parentElement as HTMLElement);
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});
