// Cloud backup of My Studio (src/services/backend/studioSync.ts), for the signed-in person only,
// with their own access token. Every request is a POST naming an action:
//
//   ?action=put&id=&kind=&name=&updatedAt=   body: the save (a one-save .memestudio pack)
//       Checks its size (25 MB a save) and the person's 200 MB, stores it in the private bucket at
//       studio/<user>/<id>/<time>.memestudio, records it in studio_items, then deletes the file it
//       replaced. A save older than the one already backed up is refused (409): the newest wins.
//   ?action=delete   body: { "id": "…" }
//       Marks the save deleted (other devices then delete it too) and deletes its file.
//   ?action=links    body: { "ids": ["…", …] } (at most 50)
//       Links that download those saves for ten minutes.
//   ?action=usage
//       How much the person's backup takes, and the limit.
//
// Replies are JSON; every reply that changes the backup includes { used, limit }.
// Deploy: npx supabase functions deploy studio-sync --use-api
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { STUDIO_ITEM_MAX_BYTES, STUDIO_LIMIT_BYTES, corsHeaders, deletionTime, fits, isStale, objectKey, readPut, validId } from '../_shared/studio.ts';
import { deleteObject, putObject, signedGet, studioBucket } from '../_shared/r2.ts';

Deno.serve(async (req) => {
  const cors = corsHeaders(req.headers.get('origin'));
  const reply = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'Use POST.' });

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const bucket = studioBucket();
  if (!url || !serviceKey || !bucket) return reply(503, { error: 'Backup is not set up yet.' });
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: who, error: whoError } = token ? await admin.auth.getUser(token) : { data: null, error: true };
  const userId = who?.user?.id;
  if (whoError || !userId) return reply(401, { error: 'Sign in again first.' });

  const used = async (): Promise<number> => {
    const { data, error } = await admin.rpc('studio_bytes', { target: userId });
    if (error) throw error;
    return Number(data) || 0;
  };
  const current = async (id: string) => {
    const { data, error } = await admin
      .from('studio_items')
      .select('updated_at, bytes, object_key, deleted')
      .eq('user_id', userId)
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    return data as { updated_at: string; bytes: number; object_key: string | null; deleted: boolean } | null;
  };

  const action = new URL(req.url).searchParams.get('action');
  try {
    if (action === 'usage') return reply(200, { used: await used(), limit: STUDIO_LIMIT_BYTES });

    if (action === 'put') {
      const put = readPut(new URL(req.url).searchParams);
      if (typeof put === 'string') return reply(400, { error: put });
      const declared = Number(req.headers.get('content-length') || '0');
      if (declared > STUDIO_ITEM_MAX_BYTES) return reply(413, { error: 'too-big', limit: STUDIO_ITEM_MAX_BYTES });

      const before = await current(put.id);
      if (isStale(put.updatedAt, before?.updated_at)) return reply(409, { error: 'stale', updatedAt: before?.updated_at });

      const body = await req.arrayBuffer();
      const size = body.byteLength;
      if (size === 0) return reply(400, { error: 'Empty file.' });
      const nowUsed = await used();
      if (!fits(nowUsed, before && !before.deleted ? before.bytes : 0, size)) {
        return reply(413, { error: size > STUDIO_ITEM_MAX_BYTES ? 'too-big' : 'full', used: nowUsed, limit: STUDIO_LIMIT_BYTES });
      }

      // The checks above turn most refusals away before the upload. Saves sent at the same time can
      // all pass them, so the row is written by studio_put, which checks again under a lock for this
      // person and refuses what no longer fits (migration 20261210190000_studio_put).
      const key = objectKey(userId, put.id, put.updatedAt);
      await putObject(bucket, key, body);
      const { data: saved, error } = await admin.rpc('studio_put', {
        target: userId,
        item_id: put.id,
        item_kind: put.kind,
        item_name: put.name,
        item_updated: put.updatedAt,
        size,
        key,
        limit_bytes: STUDIO_LIMIT_BYTES,
      });
      const result = saved as { ok: boolean; reason?: string; used?: number; updated_at?: string; kept_key?: string | null; replaced_key?: string | null } | null;
      if (error || !result?.ok) {
        // The file just stored goes again, unless the backup still points to it (the same version).
        if (key !== result?.kept_key) await deleteObject(bucket, key).catch(() => {});
        if (error || !result) throw error || new Error('studio_put answered nothing');
        if (result.reason === 'stale') return reply(409, { error: 'stale', updatedAt: result.updated_at });
        return reply(413, { error: 'full', used: Number(result.used) || 0, limit: STUDIO_LIMIT_BYTES });
      }
      if (result.replaced_key) await deleteObject(bucket, result.replaced_key).catch(() => {});
      return reply(200, { ok: true, used: Number(result.used) || 0, limit: STUDIO_LIMIT_BYTES });
    }

    if (action === 'delete') {
      const { id } = (await req.json().catch(() => ({}))) as { id?: unknown };
      if (!validId(id)) return reply(400, { error: 'Bad id.' });
      const before = await current(id);
      if (before && !before.deleted) {
        const { error } = await admin
          .from('studio_items')
          .update({ deleted: true, bytes: 0, object_key: null, updated_at: deletionTime(before.updated_at) })
          .eq('user_id', userId)
          .eq('id', id);
        if (error) throw error;
        if (before.object_key) await deleteObject(bucket, before.object_key).catch(() => {});
      }
      return reply(200, { ok: true, used: await used(), limit: STUDIO_LIMIT_BYTES });
    }

    if (action === 'links') {
      const { ids } = (await req.json().catch(() => ({}))) as { ids?: unknown };
      if (!Array.isArray(ids) || ids.length > 50 || !ids.every(validId)) return reply(400, { error: 'Bad ids.' });
      const { data, error } = await admin
        .from('studio_items')
        .select('id, object_key')
        .eq('user_id', userId)
        .eq('deleted', false)
        .in('id', ids as string[]);
      if (error) throw error;
      const links: Record<string, string> = {};
      for (const row of (data || []) as { id: string; object_key: string | null }[]) {
        if (row.object_key) links[row.id] = await signedGet(bucket, row.object_key);
      }
      return reply(200, { links });
    }

    return reply(400, { error: 'Unknown action.' });
  } catch (err) {
    console.error('studio-sync', action, userId, (err as Error)?.message || err);
    return reply(500, { error: 'Backup failed. Please try again.' });
  }
});
