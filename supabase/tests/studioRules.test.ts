// @vitest-environment node
// Cloud backup's rules (supabase/functions/_shared/studio.ts), as the Edge Functions apply them.
import { describe, expect, it } from 'vitest';
import {
  STUDIO_ITEM_MAX_BYTES,
  STUDIO_LIMIT_BYTES,
  corsHeaders,
  deletionTime,
  fits,
  isStale,
  keyPath,
  objectKey,
  parseList,
  readPut,
  userPrefix,
} from '../functions/_shared/studio';

const USER = '0f8e7c1a-1234-4abc-8def-0123456789ab';

describe('readPut', () => {
  it('takes an upload\'s id, kind, name and time from the query', () => {
    const q = new URLSearchParams({ id: 'meme-1764', kind: 'sticker', name: 'Cat 🐱', updatedAt: '2026-12-01T10:00:00Z' });
    expect(readPut(q)).toEqual({ id: 'meme-1764', kind: 'sticker', name: 'Cat 🐱', updatedAt: '2026-12-01T10:00:00.000Z' });
  });

  it('refuses a bad id, a video, or a missing time, and trims a long name', () => {
    expect(readPut(new URLSearchParams({ id: '../x', kind: 'meme', updatedAt: '2026-12-01' }))).toBe('Bad id.');
    expect(readPut(new URLSearchParams({ id: 'v', kind: 'video', updatedAt: '2026-12-01' }))).toBe('Bad kind.');
    expect(readPut(new URLSearchParams({ id: 'm', kind: 'meme' }))).toBe('Bad updatedAt.');
    const long = readPut(new URLSearchParams({ id: 'm', kind: 'meme', updatedAt: '2026-12-01', name: 'x'.repeat(500) }));
    expect(typeof long !== 'string' && long.name.length).toBe(200);
  });
});

describe('objectKey', () => {
  it('puts each version of a save in the person\'s own folder', () => {
    expect(objectKey(USER, 'meme-1', '2026-12-01T10:00:00.000Z')).toBe(`studio/${USER}/meme-1/1796119200000.memestudio`);
    expect(userPrefix(USER)).toBe(`studio/${USER}/`);
  });

  it('refuses anything that could reach another folder', () => {
    expect(() => objectKey('not-a-user', 'meme-1', '2026-12-01')).toThrow();
    expect(() => objectKey(USER, '../other', '2026-12-01')).toThrow();
    expect(() => userPrefix('')).toThrow();
  });
});

describe('fits', () => {
  it('keeps each person within 200 MB and each save within 25 MB, counting a replaced save once', () => {
    expect(fits(0, 0, 1000)).toBe(true);
    expect(fits(STUDIO_LIMIT_BYTES - 10, 0, 11)).toBe(false);
    expect(fits(STUDIO_LIMIT_BYTES - 10, 5, 15)).toBe(true);
    expect(fits(0, 0, STUDIO_ITEM_MAX_BYTES + 1)).toBe(false);
  });
});

describe('isStale', () => {
  it('lets the newest save win', () => {
    expect(isStale('2026-12-01T10:00:00Z', '2026-12-01T11:00:00Z')).toBe(true);
    expect(isStale('2026-12-01T11:00:00Z', '2026-12-01T10:00:00Z')).toBe(false);
    expect(isStale('2026-12-01T11:00:00Z', null)).toBe(false);
  });
});

describe('deletionTime', () => {
  it('is now, but always after the version it deletes', () => {
    const now = Date.parse('2026-12-01T10:00:00Z');
    expect(deletionTime('2026-12-01T09:00:00Z', now)).toBe('2026-12-01T10:00:00.000Z');
    expect(deletionTime('2026-12-01T11:00:00Z', now)).toBe('2026-12-01T11:00:00.001Z');
  });
});

describe('parseList', () => {
  it('reads keys and the next page from a bucket listing', () => {
    const xml = `<ListBucketResult><IsTruncated>true</IsTruncated><Contents><Key>studio/u/a&amp;b/1.memestudio</Key></Contents>
      <Contents><Key>studio/u/c/2.memestudio</Key></Contents><NextContinuationToken>tok+1=</NextContinuationToken></ListBucketResult>`;
    expect(parseList(xml)).toEqual({ keys: ['studio/u/a&b/1.memestudio', 'studio/u/c/2.memestudio'], next: 'tok+1=' });
    expect(parseList('<ListBucketResult><IsTruncated>false</IsTruncated></ListBucketResult>')).toEqual({ keys: [], next: null });
  });

  it('encodes each part of a key for its URL', () => {
    expect(keyPath('studio/u/a:b/1.memestudio')).toBe('studio/u/a%3Ab/1.memestudio');
  });
});

describe('corsHeaders', () => {
  it('answers MemeLime\'s own origins only', () => {
    expect(corsHeaders('http://localhost:5173')['Access-Control-Allow-Origin']).toBe('http://localhost:5173');
    expect(corsHeaders('https://evil.example')['Access-Control-Allow-Origin']).toBe('https://memelime.com');
  });
});
