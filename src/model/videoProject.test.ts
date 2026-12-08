import { describe, it, expect } from 'vitest';
import { RETIRED_SOUNDS, SOUND_EFFECTS } from '../data/soundEffects';
import { VIDEO_PROJECT_VERSION, clipOpacity, isClip, migrateVideoProject } from './videoProject';

const video = { id: 'v', type: 'video', url: 'blob:x', startMs: 0, endMs: 3000 };
const text = { id: 't', type: 'text', text: 'HI', startMs: 0, endMs: 3000 };

describe('isClip', () => {
  it('accepts clips with a type, id, time range and (unless text) a file', () => {
    expect(isClip(video)).toBe(true);
    expect(isClip(text)).toBe(true);
  });

  it('rejects anything else', () => {
    expect(isClip({ ...video, type: 'hologram' })).toBe(false);
    expect(isClip({ ...video, url: undefined })).toBe(false);
    expect(isClip({ ...video, endMs: NaN })).toBe(false);
    expect(isClip({ ...video, id: 7 })).toBe(false);
    expect(isClip(null)).toBe(false);
    expect(isClip([video])).toBe(false);
  });
});

describe('migrateVideoProject', () => {
  it('reads drafts saved before versioning, dropping clips it can\'t use', () => {
    const project = migrateVideoProject({ duration: 9000, items: [video, { id: 'broken', type: 'video' }, text] });
    expect(project?.duration).toBe(9000);
    expect(project?.items.map((i) => i.id)).toEqual(['v', 't']);
  });

  it('swaps sounds the app no longer has for ones it does', () => {
    const sound = (url: string) => ({ id: url, type: 'audio', url, name: 'Old', startMs: 100, endMs: 900, trimStartMs: 50 });
    const { items } = migrateVideoProject({ items: [sound('/sounds/rick-roll.mp3'), sound('/sounds/bruh.mp3'), sound('blob:x')] }, 6)!;
    expect(items[0]).toMatchObject({ url: '/sounds/own/victory-fanfare.wav', name: 'Victory Fanfare', startMs: 100, endMs: 900, trimStartMs: 0 });
    expect(items[1]).toMatchObject({ url: '/sounds/bruh.mp3', name: 'Old' });
    expect(items[2]).toMatchObject({ url: 'blob:x' });
    // Every stand-in is a sound the app has.
    for (const id of Object.values(RETIRED_SOUNDS)) expect(SOUND_EFFECTS.some((s) => s.id === id)).toBe(true);
  });

  it('reads current drafts as they are', () => {
    expect(migrateVideoProject({ items: [video] }, VIDEO_PROJECT_VERSION)?.items).toEqual([video]);
  });

  it('gives version 1 text the caption look, close to how it looked', () => {
    const old = [
      { ...text, id: 'a', fontSize: 50, outline: 0.1, shadow: 'soft' },
      { ...text, id: 'b', fontSize: 50, shadow: 'glow' },
      { ...text, id: 'c', fontSize: 50, bgColor: 'black', shadow: 'hard' },
    ];
    const [a, b, c] = migrateVideoProject({ items: old }, 1)!.items as unknown as Record<string, unknown>[];
    expect(a).toMatchObject({ stroke: '#000000', strokeWidth: 5, shadowSize: 8, shadowColor: 'rgba(0, 0, 0, 0.8)' });
    expect(a).not.toHaveProperty('outline');
    expect(a).not.toHaveProperty('shadow');
    expect(b).toMatchObject({ stroke: '#000000', strokeWidth: 2, effect: 'glow' });
    expect(c).toMatchObject({ stroke: 'transparent', shadowSize: 4, shadowColor: '#000000' });
    expect(migrateVideoProject({ items: [video] }, 1)?.items).toEqual([video]);
  });

  it('gives version 2 photos the image editor\'s filter values for their colour filter', () => {
    const photo = { id: 'p', type: 'image', url: 'blob:p', startMs: 0, endMs: 1000 };
    const old = [
      { ...photo, id: 'bw', filter: { preset: 'bw' } },
      { ...photo, id: 'up', filter: { preset: null, brightness: 20, saturation: -50 } },
      { ...photo, id: 'none', filter: { preset: null } },
    ];
    const [bw, up, none] = migrateVideoProject({ items: old }, 2)!.items as unknown as Record<string, unknown>[];
    expect(bw).toMatchObject({ filterId: 'original', filters: { saturation: 0, contrast: 110, brightness: 100 } });
    expect(up).toMatchObject({ filters: { brightness: 110, contrast: 100, saturation: 50, sepia: 0 } });
    expect(none).not.toHaveProperty('filters');
    for (const p of [bw, up, none]) expect(p).not.toHaveProperty('filter');
    expect(migrateVideoProject({ items: [video] }, 2)?.items).toEqual([video]);
  });

  it('refuses drafts from a newer app version and things that aren\'t projects', () => {
    expect(migrateVideoProject({ items: [video] }, VIDEO_PROJECT_VERSION + 1)).toBeNull();
    expect(migrateVideoProject({ clips: [] })).toBeNull();
    expect(migrateVideoProject('project')).toBeNull();
  });
});

describe('clipOpacity', () => {
  it('is solid when unset or not a number, and kept within 0..1', () => {
    expect(clipOpacity({})).toBe(1);
    expect(clipOpacity({ opacity: Number.NaN })).toBe(1);
    expect(clipOpacity({ opacity: 0.3 })).toBe(0.3);
    expect(clipOpacity({ opacity: 0 })).toBe(0);
    expect(clipOpacity({ opacity: 2 })).toBe(1);
    expect(clipOpacity({ opacity: -1 })).toBe(0);
  });
});
