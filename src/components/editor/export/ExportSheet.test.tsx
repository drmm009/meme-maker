// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import ExportSheet from './ExportSheet';
import { editorStores } from '../testing/stores';
import type { EditorActions } from '../panels/selection';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const open = (o: object = {}, texts: string[] = []) => {
  const { doc, ui, wrapper } = editorStores();
  doc.setState({ captions: texts.map((text, i) => ({ id: `c${i}`, text, x: 0.5, y: 0.5 })) });
  const actions = { canvasSize: () => ({ w: 1080, h: 720 }), memeName: () => 'Drake', motionLoops: () => [], exportBlob: vi.fn(async () => new Blob(['x'], { type: 'image/png' })), exportMotion: vi.fn(async () => { throw new Error('no'); }), ...o };
  render(<ExportSheet actions={actions as unknown as EditorActions} onClose={() => {}} />, { wrapper });
  return { ui, actions };
};
const on = (name: string) => screen.getByRole('radio', { name }).getAttribute('aria-checked') === 'true';

describe('ExportSheet', () => {
  it('opens on PNG for a still meme, with no GIF or MP4', () => {
    open();
    expect(on('PNG')).toBe(true);
    expect(screen.queryByRole('radio', { name: 'MP4' })).toBeNull();
  });

  it('says which texts are left out, as nobody has written them', () => {
    open({}, ['Mine', 'and mine']);
    expect(screen.queryByText(/left out/)).toBeNull();
    cleanup();
    open({}, ['Mine', 'TEXT 2']);
    expect(screen.getByText('One text has no words of yours yet, so it is left out.')).toBeTruthy();
    cleanup();
    open({}, ['Write your caption here', 'BOTTOM TEXT']);
    expect(screen.getByText('2 texts have no words of yours yet, so they are left out.')).toBeTruthy();
  });

  it('opens on MP4 for a meme that moves, a still being there to pick', () => {
    open({ motionLoops: () => [2] });
    expect(on('MP4')).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'PNG' }));
    expect(on('PNG')).toBe(true);
    expect(screen.getByText('This is a still. GIF and MP4 keep it moving.')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'GIF' }));
    expect(on('GIF')).toBe(true);
  });

  it('downloads the file, and has Share only where the browser can', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    URL.createObjectURL = () => 'blob:x';
    open();
    expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    cleanup();
    // Chrome on Android and Windows shares files too: Download is still a download.
    const share = vi.fn(async () => {});
    Object.assign(navigator, { canShare: () => true, share });
    try {
      open();
      fireEvent.click(screen.getByRole('button', { name: 'Download' }));
      await waitFor(() => expect(click).toHaveBeenCalledTimes(2));
      expect(share).not.toHaveBeenCalled();
      await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Share' }).disabled).toBe(false));
      fireEvent.click(screen.getByRole('button', { name: 'Share' }));
      await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    } finally {
      for (const k of ['canShare', 'share']) delete (navigator as unknown as Record<string, unknown>)[k];
    }
  });

  it('says so when a clip can’t be made or a copy isn’t allowed', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { ui } = open({ motionLoops: () => [2] });
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    await waitFor(() => expect(ui.getState().pasteToast).toMatchObject({ error: true, text: expect.stringMatching(/Couldn't make the MP4/) }));
    fireEvent.click(screen.getByRole('radio', { name: 'PNG' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    await waitFor(() => expect(ui.getState().pasteToast).toMatchObject({ error: true, text: expect.stringMatching(/Couldn't copy it here/) }));
  });
});
