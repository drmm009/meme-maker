import { describe, it, expect } from 'vitest';
import { fileKind, nameFromFile, newTemplateId, placementOf, slugOf, templateRow } from './adminPlan';

describe('admin plan', () => {
  it('tells a picture from a clip, and keeps a clip under an extension the Worker takes', () => {
    expect(fileKind({ name: 'IMG_1.HEIC', type: 'image/heic' })).toEqual({ kind: 'image' });
    expect(fileKind({ name: 'a.mp4', type: 'video/mp4' })).toEqual({ kind: 'video', ext: 'mp4' });
    expect(fileKind({ name: 'IMG_2.MOV', type: 'video/quicktime' })).toEqual({ kind: 'video', ext: 'mov' });
    expect(fileKind({ name: 'a.webm', type: '' })).toEqual({ kind: 'video', ext: 'webm' });
    expect(fileKind({ name: 'a.avi', type: 'video/x-msvideo' })).toBeNull();
    expect(fileKind({ name: 'notes.pdf', type: 'application/pdf' })).toBeNull();
  });

  it('names a template from its file', () => {
    expect(nameFromFile('apun-hi-bhagwan_hai (1).mp4')).toBe('Apun Hi Bhagwan Hai');
    expect(nameFromFile('IMG_2041.JPG')).toBe('IMG 2041');
  });

  it('gives a new template an id the catalog takes, short and unlikely to clash', () => {
    const id = newTemplateId('video', 'Apun Hi Bhagwan Hai!', () => 0);
    expect(id).toBe('clip-apun-hi-bhagwan-hai-aaaa');
    expect(newTemplateId('image', '???', () => 0.99)).toBe('pic-template-9999');
    const long = newTemplateId('image', 'a'.repeat(200));
    expect(long).toMatch(/^[a-z0-9][a-z0-9-]{1,63}$/);
    expect(slugOf('Café Déjà Vu')).toBe('cafe-deja-vu');
  });

  it('makes a published clip row with its length, files and placement', () => {
    const row = templateRow({ id: 'clip-x-ab12', kind: 'video', name: ' Kya Baat Hai ', category: 'desi', placement: 'trending', own: false, mediaExt: 'mp4', thumbExt: 'webp', width: 1920, height: 1080, durationMs: 4520.4 });
    expect(row).toMatchObject({
      id: 'clip-x-ab12', kind: 'video', name: 'Kya Baat Hai', category_id: 'desi', language: 'hi',
      media_path: 'uploads/clip-x-ab12/media.mp4', thumb_path: 'uploads/clip-x-ab12/thumb.webp',
      width: 1920, height: 1080, duration_ms: 4520, source: 'third-party', status: 'published', editorial_score: 150,
      default_captions: [{ text: 'ME WHEN...', fontSize: 48, y: 0.1 }],
    });
    expect(row.tags).toEqual(['clip', 'kya', 'baat', 'hai']);
    expect(String(row.media_path)).toMatch(/^[a-z0-9][a-z0-9/._-]*$/);
  });

  it('makes a picture row with top and bottom text sized to it, marked ours when we made it', () => {
    const row = templateRow({ id: 'pic-x-ab12', kind: 'image', name: 'Trollface', category: 'reaction', placement: 'normal', own: true, mediaExt: 'jpg', thumbExt: 'jpg', width: 1080, height: 1080 });
    expect(row).toMatchObject({ source: 'own', license: 'MemeLime original', duration_ms: null, language: null, editorial_score: 85 });
    expect((row.default_captions as { text: string; fontSize: number }[]).map((c) => [c.text, c.fontSize])).toEqual([['TOP TEXT', 81], ['BOTTOM TEXT', 81]]);
  });

  it('reads a score back as its placement', () => {
    expect([85, 91, 120, 150].map(placementOf)).toEqual(['normal', 'normal', 'featured', 'trending']);
  });
});
