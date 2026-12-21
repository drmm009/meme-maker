import { describe, it, expect } from 'vitest';
import { projectFromState, collectBlobUrls, restoreProject, unusedMedia, videoName, savedVideoMeta, serially, type SavedVideo, type VideoDraft } from './videoDraftStore';
import type { Clip, ImageClip } from '../model/videoProject';

// Clips written with only what each case needs.
const clips = (items: object[]) => items as Clip[];
// Stored files stand in as strings, which makeUrl reads back.
const files = (media: Record<string, string | undefined>) => media as unknown as Record<string, Blob | undefined>;

describe('videoDraftStore', () => {
  it('keeps only project fields from the editor state', () => {
    const state = { items: [], duration: 7000, canvasAspectRatio: 1, backgroundColor: '#000000', layoutSlots: [], playhead: 900, isPlaying: true, activeItemId: 'x' };
    expect(projectFromState(state)).toEqual({ items: [], duration: 7000, canvasAspectRatio: 1, backgroundColor: '#000000', layoutSlots: [] });
  });

  it('finds the blob URLs a project needs, once each', () => {
    const items = [
      { url: 'blob:http://x/1', thumbnailUrl: 'blob:http://x/2' },
      { url: 'blob:http://x/1' },
      { url: 'https://cdn/clip.mp4', thumbnailUrl: 'data:image/png;base64,AA' },
    ];
    expect(collectBlobUrls(clips(items))).toEqual(['blob:http://x/1', 'blob:http://x/2']);
  });

  it('gives restored files fresh URLs and drops clips whose file is missing', () => {
    const draft = {
      project: {
        duration: 9000,
        items: [
          { id: 'v', type: 'video', url: 'blob:old/1', thumbnailUrl: 'blob:old/2' },
          { id: 'gone', type: 'image', url: 'blob:old/3' },
          { id: 'web', type: 'audio', url: '/sounds/boom.mp3' },
          { id: 't', type: 'text', text: 'hi' },
        ],
      },
    };
    const media = files({ 'blob:old/1': 'VIDEO', 'blob:old/2': 'THUMB', 'blob:old/3': undefined });
    const project = restoreProject(draft as unknown as Pick<VideoDraft, 'project'>, media, (blob) => `blob:new/${blob}`);
    expect(project.duration).toBe(9000);
    expect(project.items.map((i) => i.id)).toEqual(['v', 'web', 't']);
    expect(project.items[0]).toMatchObject({ url: 'blob:new/VIDEO', thumbnailUrl: 'blob:new/THUMB' });
    expect((project.items[1] as { url?: string }).url).toBe('/sounds/boom.mp3');
  });

  it('keeps a cut-out picture’s original, and gives it a fresh URL too', () => {
    const items = clips([{ id: 'p', type: 'image', url: 'blob:old/cut', originalUrl: 'blob:old/photo' }]) as ImageClip[];
    expect(collectBlobUrls(items)).toEqual(['blob:old/cut', 'blob:old/photo']);
    const project = restoreProject({ project: { items } as VideoDraft['project'] }, files({ 'blob:old/cut': 'CUT', 'blob:old/photo': 'PHOTO' }), (blob) => `blob:new/${blob}`);
    expect(project.items[0]).toMatchObject({ url: 'blob:new/CUT', originalUrl: 'blob:new/PHOTO' });
  });

  it('keeps files the draft or any saved video still uses', () => {
    const keys = ['blob:a', 'blob:b', 'blob:c', 'blob:d', 42];
    expect(unusedMedia(keys, [['blob:a'], ['blob:b', 'blob:a'], undefined])).toEqual(['blob:c', 'blob:d']);
  });

  it('names a video after its first text, else its first clip', () => {
    expect(videoName(clips([{ type: 'video', name: 'clip.mp4' }, { type: 'text', text: '  when the' + String.fromCharCode(10) + ' code works ' }]))).toBe('when the code works');
    expect(videoName(clips([{ type: 'text', text: ' ' }, { type: 'image', name: 'Drake' }]))).toBe('Drake');
    expect(videoName([])).toBe('My video');
    expect(videoName(clips([{ type: 'text', text: 'x'.repeat(60) }]))).toHaveLength(40);
  });

  it('lists a saved video without its bytes, saying what file it holds', () => {
    const meta = savedVideoMeta({ id: 'v1', name: 'Hi', savedAt: 5, durationMs: 3000, thumbnail: 'data:x', project: { items: [] }, mediaKeys: [], exportBlob: { type: 'video/mp4' } } as unknown as SavedVideo);
    expect(meta).toEqual({ id: 'v1', name: 'Hi', savedAt: 5, durationMs: 3000, thumbnail: 'data:x', exportType: 'video/mp4' });
    expect(savedVideoMeta({ id: 'v2', name: 'x', savedAt: 1, durationMs: 0, thumbnail: '', project: { items: [] }, mediaKeys: [] } as unknown as SavedVideo).exportType).toBe(null);
  });
});

describe('serially', () => {
  it('runs writes one at a time, in order, even when they overlap', async () => {
    const log: string[] = [];
    const slow = (name: string, ms: number) => () => new Promise((resolve) => {
      log.push(`start ${name}`);
      setTimeout(() => { log.push(`end ${name}`); resolve(name); }, ms);
    });
    const results = await Promise.all([serially(slow('a', 30)), serially(slow('b', 5)), serially(slow('c', 1))]);
    expect(results).toEqual(['a', 'b', 'c']);
    expect(log).toEqual(['start a', 'end a', 'start b', 'end b', 'start c', 'end c']);
  });

  it('keeps going after a write fails', async () => {
    const failed = serially(async () => { throw new Error('quota'); });
    const next = serially(async () => 'ok');
    await expect(failed).rejects.toThrow('quota');
    expect(await next).toBe('ok');
  });
});
