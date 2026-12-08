// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fs = {
  writeFile: vi.fn(async (o: { path: string }) => ({ uri: `file:///${o.path}` })),
  appendFile: vi.fn(async () => {}),
  deleteFile: vi.fn(async () => {}),
  rmdir: vi.fn(async () => {}),
  readdir: vi.fn(async () => ({ files: [] as { name: string }[] })),
};
const share = vi.fn(async () => ({}));
type W = Window & { Capacitor?: unknown };
type Data = { data: string; path: string; directory: string };

let native: typeof import('./nativeFiles');
beforeEach(async () => {
  vi.resetModules();
  vi.doMock('@capacitor/filesystem', () => ({ Filesystem: fs, Directory: { Documents: 'DOCUMENTS', Cache: 'CACHE' } }));
  vi.doMock('@capacitor/share', () => ({ Share: { share } }));
  (window as W).Capacitor = { isNativePlatform: () => true };
  native = await import('./nativeFiles');
});
afterEach(() => {
  delete (window as W).Capacitor;
  vi.clearAllMocks();
  vi.doUnmock('@capacitor/filesystem');
  vi.doUnmock('@capacitor/share');
  document.body.innerHTML = '';
});

describe('saving and sharing in the Android app', () => {
  it('saves into Documents/MemeLime under a name that is free, and says so', async () => {
    fs.readdir.mockResolvedValueOnce({ files: [{ name: 'a-b.png' }] });
    await native.saveNative(new Blob(['hello']), 'a/b.png');
    expect(fs.writeFile).toHaveBeenCalledWith({ path: 'MemeLime/a-b (2).png', directory: 'DOCUMENTS', recursive: true, data: btoa('hello') });
    expect(document.body.textContent).toBe('Saved to Documents/MemeLime');
  });

  it('writes a long file in pieces that join into the same file', async () => {
    const bytes = new Uint8Array(4_000_001).map((_, i) => i % 251);
    await native.saveNative(new Blob([bytes]), 'clip.mp4');
    const calls = [...fs.writeFile.mock.calls, ...fs.appendFile.mock.calls] as unknown as [Data][];
    expect(calls.length).toBe(3);
    const joined = atob(calls.map(([c]) => c.data).join(''));
    expect(joined.length).toBe(bytes.length);
    expect(bytes.every((b, i) => joined.charCodeAt(i) === b)).toBe(true);
  });

  it('offers the share sheet when the phone will not save, and says when that fails too', async () => {
    fs.writeFile.mockRejectedValueOnce(new Error('denied'));
    await native.saveNative(new Blob(['x']), 'm.png');
    expect(share).toHaveBeenCalledWith({ title: undefined, files: ['file:///share/m.png'] });
    fs.writeFile.mockRejectedValueOnce(new Error('full')).mockRejectedValueOnce(new Error('full'));
    await native.saveNative(new Blob(['x']), 'm.png');
    expect(document.body.textContent).toContain("Couldn't save the file");
  });

  it('gives the web view navigator.share for files, a closed sheet being an AbortError', async () => {
    const nav = {} as Navigator;
    native.installNativeShare(nav);
    const file = new File(['x'], 'm.png', { type: 'image/png' });
    expect(nav.canShare({ files: [file] })).toBe(true);
    expect(nav.canShare({ url: 'https://x.y' })).toBe(false);
    await nav.share({ files: [file], title: 'Hi' });
    expect(share).toHaveBeenCalledWith({ title: 'Hi', files: ['file:///share/m.png'] });
    share.mockRejectedValueOnce(new Error('Share canceled'));
    await expect(nav.share({ files: [file] })).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('leaves a browser alone', () => {
    delete (window as W).Capacitor;
    const nav = {} as Navigator;
    native.installNativeShare(nav);
    expect(nav.share).toBeUndefined();
  });
});
