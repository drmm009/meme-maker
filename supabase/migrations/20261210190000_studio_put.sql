-- Cloud backup: a save's row is written only if it still fits, checked and written in one go.
--
-- The studio-sync Edge Function used to read what a person's backup takes, check the limit, store the
-- file and then write the row, as separate steps. Several uploads sent at once all read the same total
-- and all passed, so a person could go past the limit by as many saves as they sent together.
--
-- studio_put(...) takes a lock for that one person (other people's saves don't wait), then checks that
-- the save isn't older than the one backed up and that it fits, and writes the row, before the lock is
-- let go at the end of the transaction. The Edge Function uploads the file first and deletes it again when
-- this refuses. Only the server (service_role) may call it.
--
-- Answers { ok: true, used, replaced_key } (the file the save replaced, to delete; null when none or
-- the same file), or { ok: false, reason: 'stale', updated_at } or { ok: false, reason: 'full', used,
-- kept_key } (the file the backup still points to, which must not be deleted).
create function public.studio_put(
  target uuid,
  item_id text,
  item_kind text,
  item_name text,
  item_updated timestamptz,
  size integer,
  key text,
  limit_bytes bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  before record;
  others bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended('studio:' || target::text, 0));

  select s.updated_at, s.bytes, s.object_key, s.deleted into before
  from public.studio_items s
  where s.user_id = target and s.id = item_id;

  if found and item_updated < before.updated_at then
    return jsonb_build_object('ok', false, 'reason', 'stale', 'updated_at', before.updated_at);
  end if;

  -- Everything else this person keeps: the save being replaced doesn't count against its new version.
  select coalesce(sum(s.bytes), 0)::bigint into others
  from public.studio_items s
  where s.user_id = target and not s.deleted and s.id <> item_id;

  if others + size > limit_bytes then
    return jsonb_build_object(
      'ok', false,
      'reason', 'full',
      'used', others + (case when found and not before.deleted then before.bytes else 0 end),
      'kept_key', case when found then before.object_key end
    );
  end if;

  insert into public.studio_items as s (user_id, id, kind, name, updated_at, bytes, object_key, deleted)
  values (target, item_id, item_kind, item_name, item_updated, size, key, false)
  on conflict (user_id, id) do update set
    kind = excluded.kind,
    name = excluded.name,
    updated_at = excluded.updated_at,
    bytes = excluded.bytes,
    object_key = excluded.object_key,
    deleted = false;

  return jsonb_build_object(
    'ok', true,
    'used', others + size,
    'replaced_key', case when found and before.object_key is distinct from key then before.object_key end
  );
end;
$$;

revoke all on function public.studio_put(uuid, text, text, text, timestamptz, integer, text, bigint) from public, anon, authenticated;
grant execute on function public.studio_put(uuid, text, text, text, timestamptz, integer, text, bigint) to service_role;
