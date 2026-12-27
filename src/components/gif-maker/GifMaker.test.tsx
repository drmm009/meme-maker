// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within, waitFor } from '@testing-library/react';

interface Making { onProgress: (done: number) => void; signal: AbortSignal }
const makeGif = vi.fn(async (_job: unknown, _how: Making) => new Blob(['GIF89a'], { type: 'image/gif' }));

// Videos "load" as soon as they're given a source: 12 seconds, 640 × 360 (jsdom plays nothing).
const media = HTMLMediaElement.prototype;
const saved = {
  src: Object.getOwnPropertyDescriptor(media, 'src'),
  duration: Object.getOwnPropertyDescriptor(media, 'duration'),
  play: media.play,
  pause: media.pause,
};

beforeEach(() => {
  let n = 0;
  URL.createObjectURL = vi.fn(() => `blob:${++n}`);
  URL.revokeObjectURL = vi.fn();
  Object.defineProperty(media, 'src', {
    configurable: true,
    get() { return this.getAttribute('src') ?? ''; },
    set(v: string) {
      this.setAttribute('src', v);
      setTimeout(() => (this as HTMLMediaElement).onloadedmetadata?.(new Event('loadedmetadata')), 0);
    },
  });
  Object.defineProperty(media, 'duration', { configurable: true, get: () => 12 });
  Object.defineProperty(HTMLVideoElement.prototype, 'videoWidth', { configurable: true, get: () => 640 });
  Object.defineProperty(HTMLVideoElement.prototype, 'videoHeight', { configurable: true, get: () => 360 });
  media.play = vi.fn(() => Promise.resolve());
  media.pause = vi.fn();
});
afterEach(() => {
  cleanup();
  if (saved.src) Object.defineProperty(media, 'src', saved.src);
  if (saved.duration) Object.defineProperty(media, 'duration', saved.duration);
  media.play = saved.play;
  media.pause = saved.pause;
  makeGif.mockClear();
});

async function load() {
  vi.resetModules();
  vi.doMock('./renderGif', () => ({ makeGif, CAPTION_FONT: 'Impact' }));
  // The catalog's clips, as the Clips sheet gets them.
  vi.doMock('../../services/memeService', () => ({
    fetchOpenSourceMemes: () => Promise.resolve([]),
    fetchVideoClips: () => Promise.resolve([{
      id: 'clip-a', name: 'A Clip', category: 'desi', videoUrl: 'https://cdn.example/a.mp4', thumbnailUrl: 'https://cdn.example/a.webp', durationMs: 3000, width: 1280, height: 720,
    }]),
  }));
  return (await import('./GifMaker')).default;
}

const clip = () => new File(['x'], 'clip.mp4', { type: 'video/mp4' });

describe('GifMaker', () => {
  it('starts on one card to add a video, with Record, and meme clips to start from', async () => {
    const GifMaker = await load();
    render(<GifMaker onBack={() => {}} />);
    expect(screen.getByRole('heading', { name: 'GIF Studio' })).toBeTruthy();
    expect(screen.getByText('Add a video', { selector: '.ui-topbar-subtitle' })).toBeTruthy();
    // All of the card picks the video.
    expect(screen.getByLabelText('Choose a video').closest('label')?.textContent).toContain('Turn a video into a GIF');
    expect(screen.getByLabelText('Record a video').getAttribute('capture')).toBe('environment');
    // Nothing to export yet, so no Export.
    expect(screen.queryByRole('button', { name: 'Export' })).toBeNull();
    const clips = screen.getByRole('region', { name: 'Or start from a meme clip' });
    expect(clips.getAttribute('aria-busy')).toBe('true');
    expect((await within(clips).findByRole('button', { name: 'A Clip' })).textContent).toBe('3s');
    expect(clips.getAttribute('aria-busy')).toBeNull();
  });

  it('a clip on the page is downloaded at one tap, and says so if it can’t be', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 404 }));
    vi.stubGlobal('fetch', fetchMock);
    try {
      const GifMaker = await load();
      render(<GifMaker onBack={() => {}} />);
      fireEvent.click(await screen.findByRole('button', { name: 'A Clip' }));
      // Held while it comes.
      expect((screen.getByRole('button', { name: 'Getting the clip…' }) as HTMLButtonElement).disabled).toBe(true);
      expect((await screen.findByRole('alert')).textContent).toContain("couldn't be downloaded");
      fetchMock.mockImplementation(async () => new Response(new Blob(['x'], { type: 'video/mp4' })));
      fireEvent.click(screen.getByRole('button', { name: 'A Clip' }));
      expect(await screen.findByRole('slider', { name: 'Clip start' })).toBeTruthy();
      expect(screen.queryByRole('alert')).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('See all opens the meme clips; a pick is downloaded and becomes the clip', async () => {
    const fetchMock = vi.fn(async () => new Response(new Blob(['x'], { type: 'video/mp4' })));
    vi.stubGlobal('fetch', fetchMock);
    try {
      const GifMaker = await load();
      render(<GifMaker onBack={() => {}} />);
      fireEvent.click(screen.getByRole('button', { name: 'See all' }));
      const sheet = screen.getByRole('dialog', { name: 'Pick a clip' });
      fireEvent.click((await within(sheet).findAllByRole('button', { name: 'A Clip' }))[0]);
      expect(await screen.findByRole('slider', { name: 'Clip start' })).toBeTruthy();
      expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\.mp4$/));
      expect(screen.queryByRole('dialog', { name: 'Pick a clip' })).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('a video becomes a clip to trim, caption and make into a GIF to save; Back goes back to the start', async () => {
    const GifMaker = await load();
    const onSave = vi.fn();
    const back = vi.fn();
    render(<GifMaker onBack={back} onSaveToGallery={onSave} />);
    fireEvent.change(screen.getByLabelText('Choose a video'), { target: { files: [clip()] } });

    // Its first five seconds, ready to make.
    const start = await screen.findByRole('slider', { name: 'Clip start' });
    expect(start.getAttribute('aria-valuenow')).toBe('0');
    expect(screen.getByRole('slider', { name: 'Clip end' }).getAttribute('aria-valuenow')).toBe('5');
    expect(screen.getByText('Ready to make', { selector: '.ui-topbar-subtitle' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Or start from a meme clip' })).toBeNull();
    // Change (another video) is under the clip, with no Remove; Export is on the header's right.
    expect(screen.queryByRole('button', { name: 'Remove the video' })).toBeNull();
    expect(screen.getByLabelText('Change the video')).toBeTruthy();
    expect(screen.getByRole('banner').contains(screen.getByRole('button', { name: 'Export' }))).toBe(true);
    expect(screen.getAllByRole('button', { name: 'Export' })).toHaveLength(1);
    // Pause / Play on the clip.
    fireEvent.click(screen.getByRole('button', { name: 'Pause the clip' }));
    expect(screen.getByRole('button', { name: 'Play the clip' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Play the clip' }));
    expect(screen.getByRole('button', { name: 'Pause the clip' })).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Caption'), { target: { value: 'when it works' } });
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Caption place' })).getByRole('radio', { name: 'Bottom' }));
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Loop' })).getByRole('radio', { name: 'Bounce' }));
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Size' })).getByRole('radio', { name: 'Small' }));
    expect(screen.getByText('320 × 180')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    const sheet = await screen.findByRole('dialog', { name: 'Your GIF' });
    expect(makeGif).toHaveBeenCalledWith(
      expect.objectContaining({ trim: { start: 0, end: 5 }, speed: 1, loop: 'bounce', w: 320, h: 180, caption: { text: 'when it works', place: 'bottom' } }),
      expect.objectContaining({ onProgress: expect.any(Function), signal: expect.any(AbortSignal) }),
    );
    expect(screen.getByText('Ready to export', { selector: '.ui-topbar-subtitle' })).toBeTruthy();
    expect(within(sheet).getByRole('button', { name: 'Download' })).toBeTruthy();
    // Its name starts as the caption and can be edited; the edited name is what's saved.
    const name = within(sheet).getByLabelText('GIF name') as HTMLInputElement;
    expect(name.value).toBe('when it works');
    fireEvent.change(name, { target: { value: 'Friday mood' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save to My Studio' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ name: 'Friday mood', imageUrl: expect.stringMatching(/^data:image\/gif/) })));
    expect(within(sheet).getByRole('button', { name: 'Saved to My Studio' })).toBeTruthy();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    // Nothing has changed since: Export opens the same GIF again.
    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Your GIF' })).getByRole('button', { name: 'Close' }));
    expect(makeGif).toHaveBeenCalledTimes(1);

    // Back with a clip starts over on this page; with none, it leaves.
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByLabelText('Choose a video')).toBeTruthy();
    expect(screen.queryByRole('slider', { name: 'Clip start' })).toBeNull();
    expect(back).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('says how far the GIF is while it’s made; Cancel and Back stop it, with nothing said', async () => {
    const GifMaker = await load();
    const back = vi.fn();
    render(<GifMaker onBack={back} />);
    fireEvent.change(screen.getByLabelText('Choose a video'), { target: { files: [clip()] } });
    await screen.findByRole('slider', { name: 'Clip start' });
    for (const stop of ['Cancel', 'Back']) {
      makeGif.mockImplementationOnce((_job, { onProgress, signal }) => new Promise((_, reject) => {
        onProgress(0.42);
        signal.addEventListener('abort', () => reject(signal.reason));
      }));
      fireEvent.click(screen.getByRole('button', { name: 'Export' }));
      await waitFor(() => expect(screen.getByRole('progressbar', { name: 'Making your GIF' }).getAttribute('aria-valuenow')).toBe('42'));
      fireEvent.click(screen.getByRole('button', { name: stop }));
      await waitFor(() => expect(screen.queryByRole('progressbar')).toBeNull());
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.queryByRole('dialog', { name: 'Your GIF' })).toBeNull();
    }
    expect(back).not.toHaveBeenCalled();
    // One that can't be made says so.
    makeGif.mockImplementationOnce(() => Promise.reject(new Error('no')));
    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    expect((await screen.findByRole('alert')).textContent).toContain("couldn't be made");
  });

  it('refuses a sound, and says so', async () => {
    const GifMaker = await load();
    render(<GifMaker onBack={() => {}} />);
    Object.defineProperty(HTMLVideoElement.prototype, 'videoWidth', { configurable: true, get: () => 0 });
    fireEvent.change(screen.getByLabelText('Choose a video'), { target: { files: [new File(['x'], 'song.wav', { type: 'audio/wav' })] } });
    expect((await screen.findByRole('alert')).textContent).toContain('a GIF needs a video');
    fireEvent.change(screen.getByLabelText('Choose a video'), { target: { files: [clip()] } });
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('can’t be played here'));
    expect(screen.queryByRole('slider', { name: 'Clip start' })).toBeNull();
  });

  it('keeps what was being made, to carry on with after Back or another page', async () => {
    const GifMaker = await load();
    const page = render(<GifMaker onBack={() => {}} />);
    fireEvent.change(screen.getByLabelText('Choose a video'), { target: { files: [clip()] } });
    const end = await screen.findByRole('slider', { name: 'Clip end' });
    // Only just picked: nothing to lose yet.
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.queryByText('Continue editing?')).toBeNull();
    fireEvent.change(screen.getByLabelText('Choose a video'), { target: { files: [clip()] } });
    fireEvent.keyDown(await screen.findByRole('slider', { name: 'Clip end' }), { key: 'ArrowRight', shiftKey: true });
    expect(end.isConnected).toBe(false);
    fireEvent.change(screen.getByLabelText('Caption'), { target: { value: 'when it works' } });
    page.unmount();
    render(<GifMaker onBack={() => {}} />);
    expect(screen.getByRole('status').textContent).toContain('when it works · 6.0 s clip');
    fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
    expect((screen.getByLabelText('Caption') as HTMLInputElement).value).toBe('when it works');
    expect(screen.getByRole('slider', { name: 'Clip end' }).getAttribute('aria-valuenow')).toBe('6');
    // Dismissed, it isn't offered again.
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    cleanup();
    render(<GifMaker onBack={() => {}} />);
    expect(screen.queryByText('Continue editing?')).toBeNull();
  });
});
