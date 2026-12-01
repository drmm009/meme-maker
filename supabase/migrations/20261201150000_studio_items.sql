-- Cloud backup of My Studio (signed-in people only): one row per meme, sticker or GIF a person has
-- saved, so their other devices learn what to download. The save itself is one file in the private
-- R2 bucket memelime-studio, at object_key (a one-save .memestudio pack, src/model/studioBackup.ts).
--
-- Only the studio-sync Edge Function writes rows (as service_role): it checks the file's real size
-- in R2 against the person's 200 MB before recording it. People read only their own rows. A deleted
-- save stays as a row with deleted = true (and no file), so other devices delete it too.
create table public.studio_items (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9_.:-]{1,100}$'),
  kind text not null check (kind in ('meme', 'sticker', 'gif')),
  name text not null default '' check (char_length(name) <= 200),
  -- When the save was last made, on the device that made it (GalleryRecord.updatedAt). Newest wins.
  updated_at timestamptz not null,
  bytes integer not null default 0 check (bytes >= 0),
  object_key text check (object_key ~ '^studio/[0-9a-f-]{36}/'),
  deleted boolean not null default false,
  -- When the server last changed this row: a device asks for rows changed since it last looked.
  changed_at timestamptz not null default clock_timestamp(),
  primary key (user_id, id),
  check (deleted or object_key is not null)
);

create index studio_items_changed on public.studio_items (user_id, changed_at);

create function public.studio_items_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.changed_at := clock_timestamp();
  return new;
end;
$$;

create trigger studio_items_touch before insert or update on public.studio_items
  for each row execute function public.studio_items_touch();

alter table public.studio_items enable row level security;

create policy "Users read their own studio" on public.studio_items
  for select to authenticated using (user_id = auth.uid());

revoke all on public.studio_items from anon, authenticated;
grant select on public.studio_items to authenticated;
grant all on public.studio_items to service_role;

-- What a person's backup takes up, for the 200 MB limit (studio-sync) and the app's "used" line.
create function public.studio_bytes(target uuid)
returns bigint
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(bytes), 0)::bigint from public.studio_items where user_id = target and not deleted;
$$;

revoke all on function public.studio_bytes(uuid) from public, anon, authenticated;
grant execute on function public.studio_bytes(uuid) to service_role;
