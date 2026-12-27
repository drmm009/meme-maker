// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import VideoTrimmer from './VideoTrimmer';

afterEach(cleanup);

// A clip `seconds` long, loaded.
const open = (seconds = 10) => {
  const onApply = vi.fn();
  const onClose = vi.fn();
  const { container } = render(<VideoTrimmer videoUrl="clip.mp4" onApply={onApply} onClose={onClose} />);
  const video = container.querySelector('video')!;
  Object.defineProperty(video, 'duration', { value: seconds, configurable: true });
  video.pause = () => {};
  fireEvent.loadedMetadata(video);
  return { onApply, onClose, video };
};
const handle = (name: string) => screen.getByRole<HTMLInputElement>('slider', { name });

describe('VideoTrimmer', () => {
  it('adds the whole clip, or the part between its handles', () => {
    const { onApply } = open();
    fireEvent.click(screen.getByRole('button', { name: 'Add to meme' }));
    expect(onApply).toHaveBeenLastCalledWith(0, 10);
    fireEvent.change(handle('Where it starts'), { target: { value: '2' } });
    fireEvent.change(handle('Where it ends'), { target: { value: '5' } });
    expect(screen.getByText('3.0 s')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add to meme' }));
    expect(onApply).toHaveBeenLastCalledWith(2, 5);
  });

  it('never lets the handles cross, or leave less than half a second', () => {
    const { onApply } = open();
    fireEvent.change(handle('Where it ends'), { target: { value: '4' } });
    fireEvent.change(handle('Where it starts'), { target: { value: '9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add to meme' }));
    expect(onApply).toHaveBeenLastCalledWith(3.5, 4);
  });

  it('closes with Cancel or Escape, and says when a clip can’t be played', () => {
    const { onClose, video } = open();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
    fireEvent.error(video);
    expect(screen.getByRole('alert').textContent).toMatch(/can’t play that clip/);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Add to meme' }).disabled).toBe(true);
  });
});
