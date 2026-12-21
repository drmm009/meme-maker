// @vitest-environment node
// Cloud backup's rules (supabase/functions/_shared/studio.ts), as the Edge Functions apply them.
import { describe, expect, it, vi } from 'vitest';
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
  readCapped,
  readPut,
  storeSave,
  userPrefix,
  wroteNothing,
} from '../functions/_shared/studio';

const USER = '0f8e7c1a-1234-4abc-8def-0123456789ab';
const UPLOAD = '5b1d2c3e-1234-4abc-8def-0123456789ab';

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
    expect(objectKey(USER, 'meme-1', '2026-12-01T10:00:00.000Z', UPLOAD)).toBe(`studio/${USER}/meme-1/1796119200000-${UPLOAD}.memestudio`);
    expect(userPrefix(USER)).toBe(`studio/${USER}/`);
  });

  it('refuses anything that could reach another folder', () => {
    expect(() => objectKey('not-a-user', 'meme-1', '2026-12-01', UPLOAD)).toThrow();
    expect(() => objectKey(USER, '../other', '2026-12-01', UPLOAD)).toThrow();
    expect(() => objectKey(USER, 'meme-1', '2026-12-01', '../x')).toThrow();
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

describe('storeSave', () => {
  // A bucket holding the backup's file (`old`), and a database that answers `answer`.
  async function run(answer: { data?: unknown; error?: { code?: string; message: string } }, upload = async () => {}) {
    const files = new Set(['old']);
    const result = await storeSave('new', {
      upload: async () => {
        await upload();
        files.add('new');
      },
      record: async () => ({ data: answer.data ?? null, error: answer.error ?? null }),
      remove: async (k) => void files.delete(k),
    }).catch((err: { message: string }) => err.message);
    return { result, files: [...files] };
  }

  it('keeps the new file and deletes the one it replaced', async () => {
    const { result, files } = await run({ data: { ok: true, used: 5, replaced_key: 'old' } });
    expect(result).toMatchObject({ ok: true, used: 5 });
    expect(files).toEqual(['new']);
    expect((await run({ data: { ok: true, used: 5, replaced_key: null } })).files).toEqual(['old', 'new']);
  });

  it('deletes only the new file when the save is refused or fails', async () => {
    expect((await run({ data: { ok: false, reason: 'full', used: 9 } })).files).toEqual(['old']);
    expect((await run({ data: { ok: false, reason: 'stale' } })).files).toEqual(['old']);
    expect(await run({ error: { code: '22P05', message: 'bad text' } })).toEqual({ result: 'bad text', files: ['old'] });
    expect(await run({}, async () => { throw new Error('R2 put 500'); })).toEqual({ result: 'R2 put 500', files: ['old'] });
  });

  it('keeps both files when it cannot tell whether the row was written', async () => {
    for (const error of [{ message: 'fetch failed' }, { code: '', message: 'fetch failed' }, { code: 'PGRST001', message: 'lost' }, { code: '08006', message: 'lost' }]) {
      expect((await run({ error })).files).toEqual(['old', 'new']);
    }
    expect((await run({ data: null })).files).toEqual(['old', 'new']);
  });

  it('is not undone by a file that would not delete', async () => {
    const remove = vi.fn(async () => { throw new Error('R2 delete 500'); });
    const answer = { ok: true, used: 1, replaced_key: 'old' };
    await expect(storeSave('new', { upload: async () => {}, record: async () => ({ data: answer, error: null }), remove })).resolves.toEqual(answer);
    expect(remove).toHaveBeenCalledWith('old');
  });

  it('knows which database errors wrote nothing', () => {
    expect(['23514', '42501', '57014', '22P05'].every((code) => wroteNothing({ code }))).toBe(true);
    expect([undefined, '', 'PGRST002', '08006', '57P01'].some((code) => wroteNothing({ code }))).toBe(false);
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

describe('readCapped', () => {
  const stream = (...chunks: number[]) =>
    new ReadableStream<Uint8Array>({
      start(c) {
        chunks.forEach((n, i) => c.enqueue(new Uint8Array(n).fill(i + 1)));
        c.close();
      },
    });

  it('joins the chunks of an upload within the cap', async () => {
    const out = await readCapped(stream(3, 2), 5);
    expect([...new Uint8Array(out as ArrayBuffer)]).toEqual([1, 1, 1, 2, 2]);
  });

  it('stops reading, and answers null, once an upload passes the cap', async () => {
    let pulled = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull(c) {
        pulled++;
        c.enqueue(new Uint8Array(4));
      },
    });
    expect(await readCapped(endless, 10)).toBeNull();
    expect(pulled).toBeLessThan(10);
  });

  it('reads no body as empty', async () => {
    expect((await readCapped(null, 10))?.byteLength).toBe(0);
  });
});
