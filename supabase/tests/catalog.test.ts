// @vitest-environment node
// The catalog migration's tables, checks and access rules, run against PGlite (testDb.ts).
import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { actAs, openTestDb } from './testDb';

const ALICE = '00000000-0000-4000-8000-00000000000a';
const BOB = '00000000-0000-4000-8000-00000000000b';

let db: PGlite;

const rows = async <T>(sql: string, params: unknown[] = []): Promise<T[]> => (await db.query<T>(sql, params)).rows;
const ids = async (sql: string, params: unknown[] = []): Promise<string[]> => (await rows<{ id: string }>(sql, params)).map((r) => r.id);

type TemplateRow = Record<string, unknown>;
const template = (id: string, extra: TemplateRow = {}): TemplateRow => ({
  id,
  kind: 'image',
  name: id,
  category_id: 'animals',
  media_path: `templates/${id}.webp`,
  thumb_path: `thumbs/${id}.webp`,
  source: 'cc0',
  license: 'CC0 1.0',
  ...extra,
});

async function insertTemplate(t: TemplateRow): Promise<void> {
  const cols = Object.keys(t);
  await db.query(
    `insert into public.templates (${cols.join(', ')}) values (${cols.map((_, i) => `$${i + 1}`).join(', ')})`,
    Object.values(t)
  );
}

beforeAll(async () => {
  db = await openTestDb();
  await actAs(db, 'postgres');
  await db.query('insert into auth.users (id, email) values ($1, $2), ($3, $4)', [ALICE, 'alice@example.com', BOB, 'bob@example.com']);
  await insertTemplate(template('cat-wave', { status: 'published' }));
  await insertTemplate(template('cat-draft'));
  await insertTemplate(template('laugh-clip', { kind: 'video', category_id: 'funny', media_path: 'clips/laugh.mp4', duration_ms: 2400, status: 'published' }));
  // Starting Postgres in WebAssembly and running every migration can take a while when the whole
  // suite runs at once.
}, 60000);

describe('categories', () => {
  it('are readable by anyone, in order', async () => {
    await actAs(db, 'anon');
    const list = await ids('select id from public.categories order by sort');
    expect(list[0]).toBe('social');
    expect(list).toContain('green-screen');
    expect(list).toContain('formats');
    expect(list).toHaveLength(12);
  });
});

describe('templates', () => {
  // The seeded meme formats (format-*), animal photos (animal-*) and classics (classic-*) are published
  // too; these tests' own templates are the rest.
  const OWN = `select id from public.templates where id not like 'format-%' and id not like 'animal-%' and id not like 'classic-%' and id not like 'clip-%' order by id`;

  it('shows only published templates to the app', async () => {
    await actAs(db, 'anon');
    expect(await ids(OWN)).toEqual(['cat-wave', 'laugh-clip']);
    await actAs(db, 'authenticated', ALICE);
    expect(await ids(OWN)).toEqual(['cat-wave', 'laugh-clip']);
  });

  it('has MemeLime\'s 27 meme formats published, pictures on our own storage', async () => {
    await actAs(db, 'anon');
    const formats = await rows<{ id: string; category_id: string; media_path: string; source: string }>(
      `select id, category_id, media_path, source from public.templates where id like 'format-%' order by id`
    );
    // 50 were added; the 23 mascot formats were retired (20261209170000_retire_mascot_formats.sql).
    expect(formats).toHaveLength(27);
    expect(formats.map((f) => f.id)).not.toContain('format-smiling-through-it');
    for (const f of formats) {
      expect(f.category_id).toBe('formats');
      expect(f.source).toBe('own');
      expect(f.media_path).toMatch(/^images\/formats\/[a-z-]+\.svg$/);
    }
  });

  it('has the 20 animal photos published, each with its CC0 source', async () => {
    await actAs(db, 'anon');
    const animals = await rows<{ category_id: string; media_path: string; source: string; license: string; attribution: string; source_url: string }>(
      `select category_id, media_path, source, license, attribution, source_url from public.templates where id like 'animal-%'`
    );
    expect(animals).toHaveLength(20);
    for (const a of animals) {
      expect(a).toMatchObject({ category_id: 'animals', source: 'cc0', license: 'CC0 1.0' });
      expect(a.media_path).toMatch(/^images\/animals\/[a-z-]+\.webp$/);
      expect(a.attribution).toMatch(/ \/ StockSnap$/);
      expect(a.source_url).toMatch(/^https:\/\/stocksnap\.io\/photo\//);
    }
  });

  it('has a guide for the AI Meme maker on every format and classic, its places inside the picture', async () => {
    await actAs(db, 'anon');
    type Box = { for: string; x: number; y: number; w?: number; h?: number; ink?: string; fontSize?: number };
    const guides = await rows<{ id: string; guide: { about: string; boxes: Box[] } | null; background: string | null }>(
      `select id, options->'aiGuide' as guide, options->>'canvasBgColor' as background from public.templates where id like 'format-%' or id like 'classic-%'`
    );
    expect(guides.filter((g) => !g.guide).map((g) => g.id)).toEqual([]);
    // The template's other options stay.
    expect(guides.filter((g) => g.background).length).toBeGreaterThan(0);
    for (const { id, guide } of guides) {
      // Within what the Worker takes (cloudflare/ai-worker/src/captions.ts).
      expect(guide!.about.length, id).toBeLessThanOrEqual(320);
      expect(guide!.boxes.length, id).toBeGreaterThanOrEqual(1);
      expect(guide!.boxes.length, id).toBeLessThanOrEqual(9);
      for (const b of guide!.boxes) {
        expect(b.for.length > 0 && b.for.length <= 120, id).toBe(true);
        expect(b.x > 0 && b.x < 1 && b.y > 0 && b.y < 1, id).toBe(true);
        if (b.fontSize) continue;
        expect(['dark', 'light'], id).toContain(b.ink);
        for (const [at, size] of [[b.x, b.w!], [b.y, b.h!]]) expect(size > 0 && at - size / 2 > -0.001 && at + size / 2 < 1.001, id).toBe(true);
      }
    }
  });

  it('has the classic meme templates published, marked third-party, pictures on our own storage', async () => {
    await actAs(db, 'anon');
    const classics = await rows<{ media_path: string; thumb_path: string; source: string; default_captions: unknown[] }>(
      `select media_path, thumb_path, source, default_captions from public.templates where id like 'classic-%'`
    );
    expect(classics).toHaveLength(178);
    for (const c of classics) {
      expect(c.source).toBe('third-party');
      expect(c.media_path).toMatch(/^images\/classics\/[a-z0-9-]+\.webp$/);
      expect(c.thumb_path).toMatch(/^images\/classics\/thumbs\/[a-z0-9-]+\.webp$/);
      expect(c.default_captions).toHaveLength(2);
    }
  });

  it('files the classics in the categories the screens list, by hand (src/data/templateCategories.ts)', async () => {
    await actAs(db, 'anon');
    const filed = await rows<{ id: string; category_id: string }>(`select id, category_id from public.templates where id like 'classic-%'`);
    const by = Object.fromEntries(filed.map((r) => [r.id, r.category_id]));
    expect(new Set(filed.map((r) => r.category_id))).toEqual(new Set(['reaction', 'comparison', 'work', 'relatable', 'animals', 'classic']));
    expect(by['classic-blinking-guy']).toBe('reaction');
    expect(by['classic-here-we-go-again']).toBe('reaction');
    expect(by['classic-naruto-handshake-meme-template']).toBe('comparison');
    expect(by['classic-hard-to-swallow-pills']).toBe('relatable');
    expect(by['classic-success-kid']).toBe('classic');
  });

  it('has the meme video clips published, marked third-party, clips and thumbnails on our own storage', async () => {
    await actAs(db, 'anon');
    const clips = await rows<{ id: string; kind: string; category_id: string; media_path: string; thumb_path: string; source: string; duration_ms: number; width: number; height: number; editorial_score: number }>(
      `select id, kind, category_id, media_path, thumb_path, source, duration_ms, width, height, editorial_score from public.templates where id like 'clip-%'`
    );
    expect(clips).toHaveLength(153);
    for (const c of clips) {
      expect(c.kind).toBe('video');
      expect(c.source).toBe('third-party');
      expect(c.media_path).toMatch(/^videos\/clips\/[a-z0-9-]+\.mp4$/);
      expect(c.thumb_path).toMatch(/^videos\/clips\/thumbs\/[a-z0-9-]+\.webp$/);
      expect(c.duration_ms).toBeGreaterThan(0);
      expect(c.width * c.height).toBeGreaterThan(0);
      expect(c.editorial_score).toBeLessThan(140);
    }
    const by = Object.fromEntries(clips.map((c) => [c.id, c.category_id]));
    expect(new Set(clips.map((c) => c.category_id))).toEqual(new Set(['desi', 'reaction', 'animals']));
    expect(by['clip-apun-hi-bhagwan-hai']).toBe('desi');
    expect(by['clip-emotional-damage']).toBe('reaction');
    expect(by['clip-dog-riding-a-buffalo']).toBe('animals');
  });

  it('ranks the best-known classics above the rest, and none into Trending (140 and up)', async () => {
    await actAs(db, 'anon');
    const scores = await rows<{ editorial_score: number; n: number }>(
      `select editorial_score, count(*)::int as n from public.templates where id like 'classic-%' group by 1 order by 1`
    );
    expect(scores).toEqual([{ editorial_score: 91, n: 143 }, { editorial_score: 120, n: 35 }]);
  });

  it('cannot be changed from the app', async () => {
    await actAs(db, 'anon');
    await expect(insertTemplate(template('sneaky', { status: 'published' }))).rejects.toThrow(/permission denied/);
    await expect(db.query(`update public.templates set name = 'x' where id = 'cat-wave'`)).rejects.toThrow(/permission denied/);
    await expect(db.query(`delete from public.templates where id = 'cat-wave'`)).rejects.toThrow(/permission denied/);
    // Signed in but no admin: nothing is deleted.
    await actAs(db, 'authenticated', ALICE);
    expect((await db.query(`delete from public.templates where id = 'cat-wave'`)).affectedRows).toBe(0);
  });

  it('cannot be added or changed by a signed-in person who is not an admin', async () => {
    await actAs(db, 'authenticated', BOB);
    expect((await rows<{ is_admin: boolean }>('select public.is_admin()'))[0].is_admin).toBe(false);
    await expect(insertTemplate(template('bob-adds', { status: 'published' }))).rejects.toThrow(/row-level security/);
    const changed = await db.query(`update public.templates set name = 'x' where id = 'cat-wave'`);
    expect(changed.affectedRows).toBe(0);
    expect((await db.query(`delete from public.templates where id = 'cat-wave'`)).affectedRows).toBe(0);
    expect(await ids(`select id from public.templates where id = 'cat-draft'`)).toEqual([]);
  });

  it('can be added, changed, hidden and seen whatever their status by an admin', async () => {
    await actAs(db, 'postgres');
    await db.query('insert into public.admins (user_id) values ($1)', [ALICE]);
    await actAs(db, 'authenticated', ALICE);
    expect((await rows<{ is_admin: boolean }>('select public.is_admin()'))[0].is_admin).toBe(true);
    await insertTemplate(template('alice-adds', { status: 'published', source: 'third-party', license: 'Not licensed' }));
    await db.query(`update public.templates set name = 'Renamed', status = 'retired' where id = 'alice-adds'`);
    expect(await rows(`select name, status from public.templates where id = 'alice-adds'`)).toEqual([{ name: 'Renamed', status: 'retired' }]);
    expect(await ids(`select id from public.templates where id = 'cat-draft'`)).toEqual(['cat-draft']);
    // Hidden from everyone else.
    await actAs(db, 'anon');
    expect(await ids(`select id from public.templates where id = 'alice-adds'`)).toEqual([]);
  });

  it('can be deleted for good by an admin, its stats with it', async () => {
    await actAs(db, 'postgres');
    await insertTemplate(template('to-delete', { status: 'published' }));
    await db.query(`select public.record_template_event('to-delete', 'open')`);
    await actAs(db, 'authenticated', ALICE);
    const gone = await db.query(`delete from public.templates where id = 'to-delete'`);
    expect(gone.affectedRows).toBe(1);
    await actAs(db, 'postgres');
    expect(await ids(`select id from public.templates where id = 'to-delete'`)).toEqual([]);
    expect(await rows(`select * from public.template_stats where template_id = 'to-delete'`)).toEqual([]);
  });

  it('keeps the list of admins from the app', async () => {
    await actAs(db, 'authenticated', ALICE);
    await expect(db.query('select * from public.admins')).rejects.toThrow(/permission denied/);
    await actAs(db, 'authenticated', BOB);
    await expect(db.query('insert into public.admins (user_id) values ($1)', [BOB])).rejects.toThrow(/permission denied/);
    await actAs(db, 'anon');
    await expect(db.query('select public.is_admin()')).rejects.toThrow(/permission denied/);
  });

  it('can be managed by our scripts (service_role)', async () => {
    await actAs(db, 'service_role');
    await insertTemplate(template('from-script'));
    expect(await ids(`select id from public.templates where id = 'from-script'`)).toEqual(['from-script']);
  });

  it('gets its publish date when first published', async () => {
    await actAs(db, 'postgres');
    await insertTemplate(template('late-pub'));
    expect((await rows<{ published_at: Date | null }>(`select published_at from public.templates where id = 'late-pub'`))[0].published_at).toBeNull();
    await db.query(`update public.templates set status = 'published' where id = 'late-pub'`);
    expect((await rows<{ published_at: Date | null }>(`select published_at from public.templates where id = 'late-pub'`))[0].published_at).toBeInstanceOf(Date);
  });

  it('accepts only media on our own storage, from a known kind of source', async () => {
    await actAs(db, 'postgres');
    await expect(insertTemplate(template('imgflip-copy', { source: 'imgflip' }))).rejects.toThrow(/check constraint/);
    await expect(insertTemplate(template('hotlink', { media_path: 'https://i.imgflip.com/30b1gx.jpg' }))).rejects.toThrow(/check constraint/);
    await expect(insertTemplate(template('Bad ID'))).rejects.toThrow(/check constraint/);
  });

  it('requires a length for a video clip', async () => {
    await actAs(db, 'postgres');
    await expect(insertTemplate(template('no-length', { kind: 'video', media_path: 'clips/x.mp4' }))).rejects.toThrow(/video_has_duration/);
  });
});

describe('template stats', () => {
  it('counts opens, exports and saves of published templates', async () => {
    await actAs(db, 'anon');
    await db.query(`select public.record_template_event('cat-wave', 'open')`);
    await db.query(`select public.record_template_event('cat-wave', 'open')`);
    await actAs(db, 'authenticated', ALICE);
    await db.query(`select public.record_template_event('cat-wave', 'export')`);
    await actAs(db, 'postgres');
    const [stats] = await rows<{ opens: number; exports: number; saves: number }>(
      `select opens, exports, saves from public.template_stats where template_id = 'cat-wave' and day = current_date`
    );
    expect(stats).toEqual({ opens: 2, exports: 1, saves: 0 });
  });

  it('counts a visitor once a day per template and event, keeping no address', async () => {
    const from = (address: string) =>
      db.query(`select set_config('request.headers', $1, false)`, [JSON.stringify({ 'cf-connecting-ip': address })]);
    const opens = async () => {
      await actAs(db, 'postgres');
      return (await rows<{ opens: number }>(`select opens from public.template_stats where template_id = 'cat-wave' and day = current_date`))[0].opens;
    };
    const start = await opens();
    await actAs(db, 'anon');
    await from('203.0.113.7');
    for (let i = 0; i < 5; i++) await db.query(`select public.record_template_event('cat-wave', 'open')`);
    expect(await opens()).toBe(start + 1);
    await actAs(db, 'anon');
    await from('198.51.100.2');
    await db.query(`select public.record_template_event('cat-wave', 'open')`);
    expect(await opens()).toBe(start + 2);
    // Only salted hashes are kept, and nobody outside the function reads them.
    expect(JSON.stringify(await rows('select * from public.template_events_seen'))).not.toContain('203.0.113.7');
    await actAs(db, 'anon');
    await expect(db.query('select * from public.template_events_seen')).rejects.toThrow(/permission denied/);
    await expect(db.query('select * from public.template_event_salts')).rejects.toThrow(/permission denied/);
    await db.query(`select set_config('request.headers', '', false)`);
  });

  it('counts an IPv6 /64 as one visitor, and an IPv4 address written as IPv6 as that address', async () => {
    const from = (address: string) =>
      db.query(`select set_config('request.headers', $1, false)`, [JSON.stringify({ 'cf-connecting-ip': address })]);
    const saves = async () => {
      await actAs(db, 'postgres');
      return (await rows<{ saves: number }>(`select saves from public.template_stats where template_id = 'laugh-clip' and day = current_date`))[0]?.saves ?? 0;
    };
    const start = await saves();
    await actAs(db, 'anon');
    for (const address of ['2001:db8:1:2::1', '2001:db8:1:2::abcd', '2001:db8:1:2:ffff:ffff:ffff:ffff']) {
      await from(address);
      await db.query(`select public.record_template_event('laugh-clip', 'save')`);
    }
    expect(await saves()).toBe(start + 1);
    await actAs(db, 'anon');
    await from('192.0.2.44');
    await db.query(`select public.record_template_event('laugh-clip', 'save')`);
    await from('::ffff:192.0.2.44');
    await db.query(`select public.record_template_event('laugh-clip', 'save')`);
    expect(await saves()).toBe(start + 2);
    await actAs(db, 'anon');
    await db.query(`select set_config('request.headers', '', false)`);
  });

  it('counts one wider network (IPv6 /48, IPv4 /24) at most 50 times a day per template and event', async () => {
    const from = (address: string) =>
      db.query(`select set_config('request.headers', $1, false)`, [JSON.stringify({ 'cf-connecting-ip': address })]);
    const exports = async () => {
      await actAs(db, 'postgres');
      return (await rows<{ exports: number }>(`select exports from public.template_stats where template_id = 'laugh-clip' and day = current_date`))[0]?.exports ?? 0;
    };
    const start = await exports();
    await actAs(db, 'anon');
    // 80 different /64s in one /48: 50 count.
    for (let i = 0; i < 80; i++) {
      await from(`2001:db8:77:${i.toString(16)}::1`);
      await db.query(`select public.record_template_event('laugh-clip', 'export')`);
    }
    expect(await exports()).toBe(start + 50);
    // Other events, templates and networks still count.
    await actAs(db, 'anon');
    await db.query(`select public.record_template_event('laugh-clip', 'open')`);
    await from('2001:db8:78::1');
    await db.query(`select public.record_template_event('laugh-clip', 'export')`);
    expect(await exports()).toBe(start + 51);
    // 60 IPv4 addresses in one /24: 50 count.
    await actAs(db, 'anon');
    for (let i = 1; i <= 60; i++) {
      await from(`198.51.100.${i}`);
      await db.query(`select public.record_template_event('laugh-clip', 'export')`);
    }
    expect(await exports()).toBe(start + 101);
    await actAs(db, 'postgres');
    const [{ seen }] = await rows<{ seen: number }>(`select count(*)::int as seen from public.template_events_seen where template_id = 'laugh-clip' and event = 'export'`);
    expect(seen).toBe(101);
    await actAs(db, 'anon');
    await db.query(`select set_config('request.headers', '', false)`);
  });

  it('keeps text that is not an address as the visitor, and the network helper from the app', async () => {
    await actAs(db, 'postgres');
    expect((await rows<{ n: string }>(`select public.address_network('not-an-ip', 24, 48) as n`))[0].n).toBe('not-an-ip');
    expect((await rows<{ n: string }>(`select public.address_network('2001:db8:1:2:3:4:5:6', 32, 64) as n`))[0].n).toBe('2001:db8:1:2::');
    expect((await rows<{ n: string }>(`select public.address_network('::ffff:203.0.113.9', 24, 48) as n`))[0].n).toBe('203.0.113.0');
    await actAs(db, 'anon');
    await expect(db.query(`select public.address_network('192.0.2.1', 24, 48)`)).rejects.toThrow(/permission denied/);
  });

  it('ignores drafts and unknown templates, and refuses unknown events', async () => {
    await actAs(db, 'anon');
    await db.query(`select public.record_template_event('cat-draft', 'open')`);
    await db.query(`select public.record_template_event('no-such-template', 'open')`);
    await expect(db.query(`select public.record_template_event('cat-wave', 'like')`)).rejects.toThrow(/unknown template event/);
    await actAs(db, 'postgres');
    expect(await rows(`select * from public.template_stats where template_id in ('cat-draft', 'no-such-template')`)).toEqual([]);
  });

  it('cannot be read or written directly from the app', async () => {
    await actAs(db, 'anon');
    await expect(db.query('select * from public.template_stats')).rejects.toThrow(/permission denied/);
    await actAs(db, 'authenticated', ALICE);
    await expect(db.query(`insert into public.template_stats (template_id, opens) values ('cat-wave', 1000)`)).rejects.toThrow(/permission denied/);
  });
});

describe('favourites', () => {
  it('belong to the signed-in user, who alone sees them', async () => {
    await actAs(db, 'authenticated', ALICE);
    await db.query(`insert into public.favorites (template_id) values ('cat-wave'), ('181913649')`);
    expect((await rows<{ template_id: string }>('select template_id from public.favorites order by template_id')).map((r) => r.template_id)).toEqual(['181913649', 'cat-wave']);
    await actAs(db, 'authenticated', BOB);
    expect(await rows('select * from public.favorites')).toEqual([]);
  });

  it('cannot be added for someone else, or when signed out', async () => {
    await actAs(db, 'authenticated', BOB);
    await expect(db.query('insert into public.favorites (user_id, template_id) values ($1, $2)', [ALICE, 'cat-wave'])).rejects.toThrow(/permission denied/);
    await actAs(db, 'anon');
    await expect(db.query(`insert into public.favorites (template_id) values ('cat-wave')`)).rejects.toThrow(/permission denied/);
  });

  it('can be removed only by their owner', async () => {
    await actAs(db, 'authenticated', BOB);
    expect((await db.query(`delete from public.favorites where template_id = 'cat-wave'`)).affectedRows).toBe(0);
    await actAs(db, 'authenticated', ALICE);
    expect((await db.query(`delete from public.favorites where template_id = 'cat-wave'`)).affectedRows).toBe(1);
  });
});

describe('profiles', () => {
  it('is made for each new account and seen only by its owner', async () => {
    await actAs(db, 'authenticated', ALICE);
    expect(await ids('select id from public.profiles')).toEqual([ALICE]);
    await actAs(db, 'anon');
    await expect(db.query('select * from public.profiles')).rejects.toThrow(/permission denied/);
  });

  it('lets its owner pick a valid handle and name, and nobody else', async () => {
    await actAs(db, 'authenticated', ALICE);
    await db.query(`update public.profiles set handle = 'alice_memes', display_name = 'Alice' where id = $1`, [ALICE]);
    expect(await rows('select handle, display_name from public.profiles')).toEqual([{ handle: 'alice_memes', display_name: 'Alice' }]);
    await expect(db.query(`update public.profiles set handle = 'Not OK!' where id = $1`, [ALICE])).rejects.toThrow(/check constraint/);
    expect((await db.query(`update public.profiles set display_name = 'Hacked' where id = $1`, [BOB])).affectedRows).toBe(0);
    await actAs(db, 'authenticated', BOB);
    await expect(db.query(`update public.profiles set handle = 'alice_memes' where id = $1`, [BOB])).rejects.toThrow(/duplicate key/);
  });
});

describe('takedown requests', () => {
  it('arrive only through the server (the report-template function), and nobody in the app reads them', async () => {
    for (const [role, id] of [['anon', ''], ['authenticated', ALICE]] as const) {
      await actAs(db, role, id);
      await expect(
        db.query('insert into public.takedown_requests (claimant, contact, reason) values ($1, $2, $3)', ['Me', 'me@example.com', 'This picture is mine, please remove it.'])
      ).rejects.toThrow(/permission denied/);
      await expect(db.query('select * from public.takedown_requests')).rejects.toThrow(/permission denied/);
    }
    await actAs(db, 'service_role');
    await db.query(
      `insert into public.takedown_requests (template_id, template_ref, template_name, claimant, contact, reason, rights_holder)
       values ($1, $1, 'Cat wave', 'Rights Owner Ltd', 'legal@example.com', 'This picture is ours and was used without permission.', true),
              (null, 'imgflip-181913649', 'Drake Hotline Bling', 'Someone', 'a@example.com', 'This one is not licensed for reuse.', false)`,
      ['cat-wave']
    );
    expect(await rows('select template_id, template_ref, status, rights_holder from public.takedown_requests order by id')).toEqual([
      { template_id: 'cat-wave', template_ref: 'cat-wave', status: 'open', rights_holder: true },
      { template_id: null, template_ref: 'imgflip-181913649', status: 'open', rights_holder: false },
    ]);
  });
});

describe('deleting an account', () => {
  const CAROL = '00000000-0000-4000-8000-00000000000c';
  const signIn = (actor: string, action = 'login') => JSON.stringify({ actor_id: actor, action });

  it('takes the profile and favourites with it, and forgets the sign-in records', async () => {
    await actAs(db, 'postgres');
    await db.query('insert into auth.users (id, email) values ($1, $2)', [CAROL, 'carol@example.com']);
    await db.query('insert into auth.audit_log_entries (payload, ip_address) values ($1, $4), ($2, $4), ($3, $4)', [
      signIn(CAROL),
      signIn(ALICE),
      JSON.stringify({ actor_id: '00000000-0000-0000-0000-000000000000', action: 'user_deleted', traits: { user_id: CAROL, user_email: 'carol@example.com' } }),
      '203.0.113.7',
    ]);
    await actAs(db, 'authenticated', CAROL);
    await db.query(`insert into public.favorites (template_id) values ('cat-wave')`);

    // What the delete-account function does: delete the account, then forget its sign-ins.
    await actAs(db, 'postgres');
    await db.query('delete from auth.users where id = $1', [CAROL]);
    await actAs(db, 'service_role');
    expect((await rows<{ n: number }>('select public.forget_sign_ins($1) as n', [CAROL]))[0].n).toBe(2);

    await actAs(db, 'postgres');
    expect(await ids('select id from public.profiles where id = $1', [CAROL])).toEqual([]);
    expect(await rows('select * from public.favorites where user_id = $1', [CAROL])).toEqual([]);
    expect((await rows<{ actor: string }>(`select payload ->> 'actor_id' as actor from auth.audit_log_entries`)).map((r) => r.actor)).toEqual([ALICE]);
  });

  it('forgetting sign-ins is for the server only', async () => {
    for (const [role, id] of [['anon', ''], ['authenticated', ALICE]] as const) {
      await actAs(db, role, id);
      await expect(db.query('select public.forget_sign_ins($1)', [BOB])).rejects.toThrow(/permission denied/);
    }
  });
});

describe('studio backup', () => {
  const DAVE = '00000000-0000-4000-8000-00000000000d';
  const keyOf = (user: string, id: string) => `studio/${user}/${id}/1.memestudio`;

  beforeAll(async () => {
    await actAs(db, 'postgres');
    await db.query('insert into auth.users (id, email) values ($1, $2)', [DAVE, 'dave@example.com']);
  });

  it('is written only by the server, and each person reads only their own', async () => {
    await actAs(db, 'service_role');
    await db.query(
      `insert into public.studio_items (user_id, id, kind, name, updated_at, bytes, object_key)
       values ($1, 'meme-1', 'meme', 'Cat', now(), 1000, $2), ($3, 'meme-2', 'gif', 'Dog', now(), 2500, $4)`,
      [ALICE, keyOf(ALICE, 'meme-1'), DAVE, keyOf(DAVE, 'meme-2')]
    );
    await actAs(db, 'authenticated', ALICE);
    expect(await ids('select id from public.studio_items')).toEqual(['meme-1']);
    await expect(
      db.query(`insert into public.studio_items (user_id, id, kind, updated_at, object_key) values ($1, 'x', 'meme', now(), $2)`, [ALICE, keyOf(ALICE, 'x')])
    ).rejects.toThrow(/permission denied/);
    await expect(db.query(`update public.studio_items set bytes = 0`)).rejects.toThrow(/permission denied/);
    await actAs(db, 'anon');
    await expect(db.query('select * from public.studio_items')).rejects.toThrow(/permission denied/);
  });

  it('marks when the server last changed a row, and counts only saves still there', async () => {
    await actAs(db, 'service_role');
    const before = (await rows<{ changed_at: Date }>(`select changed_at from public.studio_items where id = 'meme-2'`))[0].changed_at;
    await db.query(`update public.studio_items set deleted = true, bytes = 0, object_key = null where user_id = $1 and id = 'meme-2'`, [DAVE]);
    const after = (await rows<{ changed_at: Date }>(`select changed_at from public.studio_items where id = 'meme-2'`))[0].changed_at;
    expect(after.getTime()).toBeGreaterThan(before.getTime());
    expect(Number((await rows<{ n: string }>('select public.studio_bytes($1) as n', [ALICE]))[0].n)).toBe(1000);
    expect(Number((await rows<{ n: string }>('select public.studio_bytes($1) as n', [DAVE]))[0].n)).toBe(0);
    await actAs(db, 'authenticated', ALICE);
    await expect(db.query('select public.studio_bytes($1)', [ALICE])).rejects.toThrow(/permission denied/);
  });

  it('refuses a save without its file, a bad id or kind, or a file outside the person\'s folder', async () => {
    await actAs(db, 'service_role');
    const add = (id: string, kind: string, key: string | null) =>
      db.query(`insert into public.studio_items (user_id, id, kind, updated_at, object_key) values ($1, $2, $3, now(), $4)`, [DAVE, id, kind, key]);
    await expect(add('ok-but-no-file', 'meme', null)).rejects.toThrow(/check constraint/);
    await expect(add('bad id!', 'meme', keyOf(DAVE, 'x'))).rejects.toThrow(/check constraint/);
    await expect(add('vid', 'video', keyOf(DAVE, 'vid'))).rejects.toThrow(/check constraint/);
    await expect(add('elsewhere', 'meme', 'templates/cat.webp')).rejects.toThrow(/check constraint/);
  });

  it('goes with the account', async () => {
    await actAs(db, 'postgres');
    await db.query('delete from auth.users where id = $1', [DAVE]);
    expect(await rows('select * from public.studio_items where user_id = $1', [DAVE])).toEqual([]);
  });
});

describe('studio_put (cloud backup writes, checked under a lock)', () => {
  const ERIN = '00000000-0000-4000-8000-00000000000e';
  const LIMIT = 1000;
  const keyOf = (id: string, t: number) => `studio/${ERIN}/${id}/${t}.memestudio`;
  const at = (t: number) => new Date(t).toISOString();
  type PutResult = { ok: boolean; reason?: string; used?: number; updated_at?: string; kept_key?: string | null; replaced_key?: string | null };
  const put = async (id: string, t: number, size: number): Promise<PutResult> =>
    (
      await rows<{ r: PutResult }>(
        `select public.studio_put($1, $2, 'meme', 'name', $3::timestamptz, $4, $5, $6) as r`,
        [ERIN, id, at(t), size, keyOf(id, t), LIMIT]
      )
    )[0].r;

  beforeAll(async () => {
    await actAs(db, 'postgres');
    await db.query('insert into auth.users (id, email) values ($1, $2)', [ERIN, 'erin@example.com']);
  });

  it('writes a save that fits and refuses one that does not', async () => {
    await actAs(db, 'service_role');
    expect(await put('a', 1000, 600)).toEqual({ ok: true, used: 600, replaced_key: null });
    // Another save would take Erin to 1100: refused, and nothing is written.
    expect(await put('b', 1000, 500)).toEqual({ ok: false, reason: 'full', used: 600, kept_key: null });
    expect(await ids('select id from public.studio_items where user_id = $1', [ERIN])).toEqual(['a']);
    expect(await put('b', 1000, 400)).toEqual({ ok: true, used: 1000, replaced_key: null });
  });

  it('counts a replaced save once, and names its old file to delete', async () => {
    await actAs(db, 'service_role');
    // A new version of 'a' (600 -> 550) fits though Erin is at the limit.
    expect(await put('a', 2000, 550)).toEqual({ ok: true, used: 950, replaced_key: keyOf('a', 1000) });
    // Growing it past the limit is refused, and the file the backup points to is kept.
    expect(await put('a', 3000, 700)).toEqual({ ok: false, reason: 'full', used: 950, kept_key: keyOf('a', 2000) });
    expect(Number((await rows<{ n: string }>('select public.studio_bytes($1) as n', [ERIN]))[0].n)).toBe(950);
  });

  it('refuses a save older than the one backed up', async () => {
    await actAs(db, 'service_role');
    const r = await put('a', 1500, 10);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('stale');
    expect(new Date(r.updated_at as string).getTime()).toBe(2000);
  });

  it('brings back a deleted save, its old size no longer counted', async () => {
    await actAs(db, 'service_role');
    await db.query(`update public.studio_items set deleted = true, bytes = 0, object_key = null where user_id = $1 and id = 'b'`, [ERIN]);
    expect(await put('b', 4000, 450)).toEqual({ ok: true, used: 1000, replaced_key: null });
  });

  it('is for the server only', async () => {
    for (const [role, id] of [['anon', ''], ['authenticated', ERIN]] as const) {
      await actAs(db, role, id);
      await expect(put('c', 5000, 1)).rejects.toThrow(/permission denied/);
    }
  });
  type DeleteResult = { deleted: boolean; removed_key?: string | null };
  const del = async (id: string): Promise<DeleteResult> =>
    (await rows<{ r: DeleteResult }>(`select public.studio_delete($1, $2) as r`, [ERIN, id]))[0].r;
  const row = async (id: string) =>
    (await rows<{ deleted: boolean; bytes: number; object_key: string | null; updated_at: string }>(
      'select deleted, bytes, object_key, updated_at from public.studio_items where user_id = $1 and id = $2',
      [ERIN, id]
    ))[0];

  it('deletes a save as it is now, naming its file, dated after the version it deletes', async () => {
    await actAs(db, 'service_role');
    // A device deletes 'a' just after another backed up a newer version: the newer file is the one
    // named, so it doesn't stay in the bucket with no row, and Erin's backup no longer counts it.
    expect((await put('a', 7000, 550)).ok).toBe(true);
    expect(await del('a')).toEqual({ deleted: true, removed_key: keyOf('a', 7000) });
    const r = await row('a');
    expect(r).toMatchObject({ deleted: true, bytes: 0, object_key: null });
    expect(new Date(r.updated_at).getTime()).toBeGreaterThan(7000);
    expect(Number((await rows<{ n: string }>('select public.studio_bytes($1) as n', [ERIN]))[0].n)).toBe(450);
    // That version sent again afterwards is refused: the deletion is newer.
    expect((await put('a', 7000, 550)).reason).toBe('stale');
  });

  it('does nothing for a save already deleted, or none', async () => {
    await actAs(db, 'service_role');
    expect(await del('a')).toEqual({ deleted: false });
    expect(await del('nothing-here')).toEqual({ deleted: false });
  });

  it('deletes only for the server', async () => {
    for (const [role, id] of [['anon', ''], ['authenticated', ERIN]] as const) {
      await actAs(db, role, id);
      await expect(del('a')).rejects.toThrow(/permission denied/);
    }
  });
});
