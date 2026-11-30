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
  await insertTemplate(template('clip-laugh', { kind: 'video', category_id: 'funny', media_path: 'clips/laugh.mp4', duration_ms: 2400, status: 'published' }));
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
  // The seeded meme formats (format-*) are published too; these tests' own templates are the rest.
  const OWN = `select id from public.templates where id not like 'format-%' order by id`;

  it('shows only published templates to the app', async () => {
    await actAs(db, 'anon');
    expect(await ids(OWN)).toEqual(['cat-wave', 'clip-laugh']);
    await actAs(db, 'authenticated', ALICE);
    expect(await ids(OWN)).toEqual(['cat-wave', 'clip-laugh']);
  });

  it('starts with MemeLime\'s 15 meme formats published, pictures on our own storage', async () => {
    await actAs(db, 'anon');
    const formats = await rows<{ id: string; category_id: string; media_path: string; source: string }>(
      `select id, category_id, media_path, source from public.templates where id like 'format-%' order by id`
    );
    expect(formats).toHaveLength(15);
    for (const f of formats) {
      expect(f.category_id).toBe('formats');
      expect(f.source).toBe('own');
      expect(f.media_path).toMatch(/^images\/formats\/[a-z-]+\.svg$/);
    }
  });

  it('cannot be changed from the app', async () => {
    await actAs(db, 'anon');
    await expect(insertTemplate(template('sneaky', { status: 'published' }))).rejects.toThrow(/permission denied/);
    await expect(db.query(`update public.templates set name = 'x' where id = 'cat-wave'`)).rejects.toThrow(/permission denied/);
    await actAs(db, 'authenticated', ALICE);
    await expect(db.query(`delete from public.templates where id = 'cat-wave'`)).rejects.toThrow(/permission denied/);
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

  it('accepts only rights-cleared media on our own storage', async () => {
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
  it('can be filed by anyone but read by none of them', async () => {
    await actAs(db, 'anon');
    await db.query(
      'insert into public.takedown_requests (template_id, claimant, contact, reason) values ($1, $2, $3, $4)',
      ['cat-wave', 'Rights Owner Ltd', 'legal@example.com', 'This picture is ours and was used without permission.']
    );
    await expect(db.query('select * from public.takedown_requests')).rejects.toThrow(/permission denied/);
    await expect(
      db.query(`insert into public.takedown_requests (claimant, contact, reason, status) values ('Me', 'me@example.com', 'Please mark this as done already.', 'actioned')`)
    ).rejects.toThrow(/permission denied/);
    await actAs(db, 'postgres');
    expect(await rows<{ status: string }>('select status from public.takedown_requests')).toEqual([{ status: 'open' }]);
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
