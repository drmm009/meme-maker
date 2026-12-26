// @vitest-environment jsdom
// Which export path runs: frame by frame with WebCodecs (sound mixed by FFmpeg, or no FFmpeg at
// all when silent), a GIF written as it is drawn, or the whole render in FFmpeg as the fallback.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Clip } from '../model/videoProject';
import type { ExportOptions } from './ffmpegExport';
import type { EncodeOptions } from './webCodecsExport';

const ff = vi.hoisted(() => ({ created: 0, execs: [] as string[][], writes: [] as string[], log: '' }));
const frames = vi.hoisted(() => ({ supported: true, fail: null as string | null, calls: 0, size: [0, 0] }));

vi.mock('@ffmpeg/ffmpeg', () => ({
  FFmpeg: class {
    loaded = false;
    constructor() { ff.created++; }
    async load() { this.loaded = true; }
    listeners = new Set<(e: { message: string }) => void>();
    on(_: string, listen: (e: { message: string }) => void) { this.listeners.add(listen); }
    off(_: string, listen: (e: { message: string }) => void) { this.listeners.delete(listen); }
    async writeFile(name: string) { ff.writes.push(name); }
    async exec(args: string[]) {
      ff.execs.push(args);
      if (ff.log) this.listeners.forEach((listen) => listen({ message: ff.log }));
      // Sources have sound (the audio probe succeeds).
      return 0;
    }
    async readFile() { return new Uint8Array([7, 7, 7]); }
    async deleteFile() {}
    terminate() {}
  }
}));
vi.mock('@ffmpeg/util', () => ({ fetchFile: async () => new Uint8Array([1, 2]), toBlobURL: async (u: string) => u }));
vi.mock('./gridHelper', () => ({ generateGridImage: () => null }));
// Both ways of drawing the frames: `made` is the file each comes to.
const drawing = vi.hoisted(() => (made: number[]) => async ({ width, height, onLoaded, onFrame, isCancelled }: Required<Pick<EncodeOptions, 'width' | 'height' | 'onLoaded' | 'onFrame' | 'isCancelled'>>) => {
  const { ExportCancelledError } = await import('./exportProgress');
  frames.calls++;
  frames.size = [width, height];
  onLoaded();
  if (frames.fail === 'cancel') {
    const { cancelExport } = await import('./ffmpegExport');
    cancelExport();
    if (isCancelled()) throw new ExportCancelledError();
  }
  if (frames.fail) throw new Error(frames.fail);
  onFrame(1, 1);
  return new Uint8Array(made);
});
vi.mock('./webCodecsExport', () => ({ canEncodeMp4: async () => frames.supported, encodeProjectVideo: drawing([9, 9]) }));
vi.mock('./projectGif', () => ({ encodeProjectGif: drawing([8, 8, 8, 8]) }));

// Tests share a module cache (isolate: false): load the export fresh, so it uses this file's mocks.
vi.resetModules();
const { exportVideoFFmpeg } = await import('./ffmpegExport');
const { ExportCancelledError } = await import('./exportProgress');

beforeEach(() => {
  ff.execs = [];
  ff.writes = [];
  frames.supported = true;
  frames.fail = null;
  frames.calls = 0;
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

const text = { id: 't', type: 'text', text: 'HI', startMs: 0, endMs: 1000 };
// The clips here are written loosely, with only what each case needs.
const run = (items: object[], options: ExportOptions = {}) => exportVideoFFmpeg(items as Clip[], 1000, 16 / 9, { width: 800, height: 450 }, null, () => {}, { download: false, ...options });

describe('export paths', () => {
  it('draws background removal frame by frame only: no FFmpeg fallback', async () => {
    const cut = [{ id: 'v', type: 'video', url: 'blob:v', startMs: 0, endMs: 1000, bgRemoval: { softness: 0.3 } }];
    const before = ff.execs.length;
    frames.supported = false;
    await expect(run(cut)).rejects.toThrow(/can’t export video effects/);
    // A GIF needs nothing of the browser's video encoder.
    await expect(run(cut, { format: 'gif' })).resolves.toBeTruthy();
    frames.supported = true;
    frames.fail = 'encoder broke';
    await expect(run(cut)).rejects.toThrow('encoder broke');
    await expect(run(cut, { format: 'gif' })).rejects.toThrow('encoder broke');
    expect(ff.execs.length).toBe(before);
    frames.fail = null;
    // Off, or on a hidden clip, the usual paths stand.
    await expect(run([{ ...cut[0], hidden: true }, text], { format: 'gif' })).resolves.toBeTruthy();
  });

  it('uses the encoded picture as is for a silent project, without running FFmpeg', async () => {
    const before = ff.execs.length;
    const { blob, fileName } = await run([text]);
    expect(frames.calls).toBe(1);
    expect(ff.execs.length).toBe(before);
    expect(blob.type).toBe('video/mp4');
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(new Uint8Array([9, 9]));
    expect(fileName).toMatch(/\.mp4$/);
  });

  it('mixes sound onto the picture, copying the picture as is', async () => {
    const items = [
      { id: 'v', type: 'video', url: 'blob:v', startMs: 0, endMs: 1000, trimStartMs: 200 },
      { id: 'a', type: 'audio', url: 'blob:a', mimeType: 'audio/webm', startMs: 500, endMs: 900 },
      { id: 'm', type: 'audio', url: 'blob:m', startMs: 0, endMs: 900, muted: true },
    ];
    const { blob } = await run(items);
    const mix = ff.execs[ff.execs.length - 1];
    expect(mix.slice(0, 2)).toEqual(['-i', 'picture.mp4']);
    expect(mix).toEqual(expect.arrayContaining(['-ss', '0.2', '-i', 'input_2.mp4', '-i', 'audio_3.webm', '-c:v', 'copy', '-movflags', '+faststart']));
    expect(mix).not.toContain('blob:m');
    expect(mix[mix.indexOf('-filter_complex') + 1]).toMatch(/\[1:a\]\[aud2\]\[aud3\]amix=inputs=3/);
    expect(ff.writes).toContain('picture.mp4');
    expect(blob.size).toBe(3);
  });

  it('falls back to rendering everything in FFmpeg when the frame path fails', async () => {
    frames.fail = 'decoder broke';
    await run([text]);
    expect(frames.calls).toBe(1);
    expect(ff.execs[ff.execs.length - 1]).toContain('libx264');
  });

  it('falls back when the browser can\'t encode', async () => {
    frames.supported = false;
    await run([text]);
    expect(frames.calls).toBe(0);
    expect(ff.execs[ff.execs.length - 1]).toContain('output.mp4');
  });

  it('writes a GIF as it is drawn, its sounds left out, without running FFmpeg', async () => {
    const { blob, fileName } = await run([text, { id: 'a', type: 'audio', url: 'blob:a', startMs: 0, endMs: 900 }], { format: 'gif' });
    expect(frames.calls).toBe(1);
    expect(frames.size).toEqual([480, 270]);
    expect(ff.execs).toHaveLength(0);
    expect(blob.type).toBe('image/gif');
    expect(blob.size).toBe(4);
    expect(fileName).toMatch(/\.gif$/);
  });

  it('makes the GIF in FFmpeg when drawing its frames fails', async () => {
    frames.fail = 'decoder broke';
    const { blob } = await run([text], { format: 'gif' });
    expect(ff.execs[ff.execs.length - 1]).toContain('output.gif');
    expect(blob.size).toBe(3);
  });

  it('opens a file once for all the clips that play it, and plays one channel on both sides', async () => {
    const piece = { type: 'video', url: 'blob:v' };
    ff.log = 'Stream #0:1(und): Audio: aac (LC), 44100 Hz, mono, fltp, 69 kb/s';
    await run([{ ...piece, id: 'v1', startMs: 0, endMs: 500 }, { ...piece, id: 'v2', startMs: 500, endMs: 1000, trimStartMs: 500 }]);
    ff.log = '';
    expect(ff.writes.filter((name) => name.startsWith('input_'))).toEqual(['input_2.mp4']);
    const mix = ff.execs[ff.execs.length - 1];
    expect(mix.filter((arg) => arg === 'input_2.mp4')).toHaveLength(2);
    expect(mix[mix.indexOf('-filter_complex') + 1]).toContain('pan=stereo|c0=c0|c1=c0');
  });

  it('stops on cancel instead of falling back', async () => {
    frames.fail = 'cancel';
    const execs = ff.execs.length;
    await expect(run([text])).rejects.toBeInstanceOf(ExportCancelledError);
    expect(ff.execs.length).toBe(execs);
  });
});
