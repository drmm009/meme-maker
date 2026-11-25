// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import AiMemePrompt from './AiMemePrompt';

afterEach(() => cleanup());

describe('AiMemePrompt', () => {
  it('shows a heading, an example meme, the field and four ideas', () => {
    render(<AiMemePrompt onOpen={() => {}} />);
    expect(screen.getByRole('heading', { name: 'Meme from an idea' })).toBeDefined();
    expect(screen.getByLabelText('Your meme idea')).toBeDefined();
    const ideas = within(screen.getByRole('group', { name: 'Ideas to try' })).getAllByRole('button');
    expect(ideas.map((b) => b.textContent)).toEqual(['Roast', 'Sarcastic', 'Wholesome', 'Tech']);
    // The first idea's meme is the one shown, and its chip is lit.
    expect(ideas[0].hasAttribute('data-current')).toBe(true);
    expect(screen.getByText('Me at 7:58 when the meeting is at 8')).toBeDefined();
    // No robot, glow or sparkle badge from the old card.
    expect(document.querySelector('svg.ai-robot-3d-svg, .hero-glow-orb')).toBeNull();
  });

  it('opens the AI meme maker with the typed idea, trimmed', () => {
    const onOpen = vi.fn();
    render(<AiMemePrompt onOpen={onOpen} />);
    const field = screen.getByLabelText('Your meme idea');
    fireEvent.change(field, { target: { value: '  Exams tomorrow  ' } });
    // While typing, no idea is lit.
    expect(document.querySelector('.aph-idea[data-current]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Make this meme' }));
    expect(onOpen).toHaveBeenCalledWith('Exams tomorrow');
  });

  it('clears the field', () => {
    render(<AiMemePrompt onOpen={() => {}} />);
    const field = screen.getByLabelText('Your meme idea') as HTMLInputElement;
    fireEvent.change(field, { target: { value: 'Monday' } });
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(field.value).toBe('');
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
  });

  it('opens the maker with an idea’s prompt', () => {
    const onOpen = vi.fn();
    render(<AiMemePrompt onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button', { name: 'Tech: Pushing to production on a Friday' }));
    expect(onOpen).toHaveBeenCalledWith('Pushing to production on a Friday');
  });
});
