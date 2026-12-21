-- Cloud backup: a save is deleted under the same lock as studio_put writes it.
--
-- The studio-sync Edge Function used to read a save's row and then mark it deleted, as separate
-- steps and without studio_put's lock. When another device uploaded a newer version in between, the
-- delete marked the row from the old read: it dated the deletion after the old version, and left the
-- newer version's file in the bucket with no row pointing to it (never counted, never deleted).
--
-- studio_delete(target, item_id) takes studio_put's lock for that person, reads the row as it is now,
-- and marks it deleted, dated after the version it deletes (the server's clock, but always later than
-- that version, as a device's clock may be ahead). Only the server (service_role) may call it.
--
-- Answers { deleted: true, removed_key } (the file to delete from the bucket, or null) or
-- { deleted: false } when there was no save, or it was already deleted.
create function public.studio_delete(target uuid, item_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  before record;
begin
  perform pg_advisory_xact_lock(hashtextextended('studio:' || target::text, 0));

  select s.updated_at, s.object_key, s.deleted into before
  from public.studio_items s
  where s.user_id = target and s.id = item_id;

  if not found or before.deleted then
    return jsonb_build_object('deleted', false);
  end if;

  update public.studio_items s set
    deleted = true,
    bytes = 0,
    object_key = null,
    updated_at = greatest(clock_timestamp(), before.updated_at + interval '1 millisecond')
  where s.user_id = target and s.id = item_id;

  return jsonb_build_object('deleted', true, 'removed_key', before.object_key);
end;
$$;

revoke all on function public.studio_delete(uuid, text) from public, anon, authenticated;
grant execute on function public.studio_delete(uuid, text) to service_role;
