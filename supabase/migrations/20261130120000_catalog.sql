-- MemeLime's first tables: the catalog of picture templates, social cards and video clips the app
-- offers, its categories and usage counts, plus the first things a signed-in user owns (a profile and
-- favourites) and a way for anyone to ask for a template to be taken down.
--
-- Access is granted table by table here (the project doesn't hand new tables to the API on its own):
-- anon and authenticated get only what is granted below, and row-level security decides which rows.
-- service_role (scripts and server functions, never the app) can do everything.
--
-- Content rules (decided 2026-11-30): only media MemeLime may use is hosted, so a template's source is
-- one of own / cc0 / public-domain / licensed, and its files are paths on our own storage, never links
-- to another site. Imgflip and memegen stay a live extra in the app and are not stored here.

-- Keeps updated_at current on every update.
create function public.set_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- Profiles: one per signed-in user, made when the account is created. Handle and name are chosen later.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  handle text unique check (handle ~ '^[a-z0-9_]{3,24}$'),
  display_name text check (char_length(display_name) between 1 and 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create function public.create_profile_for_new_user() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

-- ---------------------------------------------------------------------------------------------------
-- Catalog

create type public.template_kind as enum ('image', 'video', 'social');

create table public.categories (
  id text primary key check (id ~ '^[a-z0-9-]{2,32}$'),
  label text not null check (char_length(label) between 1 and 40),
  -- The kind of template it holds; null holds every kind.
  kind public.template_kind,
  sort int not null default 0,
  -- A lucide-react icon name, and the colour the app draws it in.
  icon text,
  color text check (color ~ '^#[0-9a-f]{6}$')
);

create table public.templates (
  -- Kept short and readable; the app's existing ids (vid-3683, social-tweet-card…) fit.
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{1,63}$'),
  kind public.template_kind not null,
  name text not null check (char_length(name) between 1 and 80),
  category_id text references public.categories (id) on update cascade,
  tags text[] not null default '{}',
  -- Spoken language of a clip or the caption language of a picture ('hi', 'en'…), when it has one.
  language text check (language ~ '^[a-z]{2}$'),
  -- Paths on our own storage (cdn.memelime.com/<path>): the picture or the MP4 (H.264, 720p, fast
  -- start), its WebP thumbnail, and an optional preview (a social card's sample, a clip's short loop).
  media_path text not null check (media_path ~ '^[a-z0-9][a-z0-9/._-]*$'),
  thumb_path text not null check (thumb_path ~ '^[a-z0-9][a-z0-9/._-]*$'),
  preview_path text check (preview_path ~ '^[a-z0-9][a-z0-9/._-]*$'),
  width int check (width > 0),
  height int check (height > 0),
  duration_ms int check (duration_ms > 0),
  -- The captions a template starts with, and anything else the editor needs (canvasOnly,
  -- canvasBgColor, editorMode, a layout…), as the app's templates carry them today.
  default_captions jsonb not null default '[]' check (jsonb_typeof(default_captions) = 'array'),
  options jsonb not null default '{}' check (jsonb_typeof(options) = 'object'),
  -- Where it came from and on what terms; shown in Credits & licences.
  source text not null check (source in ('own', 'cc0', 'public-domain', 'licensed')),
  license text not null check (char_length(license) between 1 and 200),
  attribution text,
  source_url text,
  status text not null default 'draft' check (status in ('draft', 'published', 'retired', 'taken-down')),
  -- Our own ranking (today's trendingScore); real use from template_stats is added to it.
  editorial_score int not null default 0,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint video_has_duration check (kind <> 'video' or duration_ms is not null),
  constraint published_has_date check (status <> 'published' or published_at is not null)
);

create index templates_listing on public.templates (status, kind, category_id);
create index templates_tags on public.templates using gin (tags);
create index templates_updated on public.templates (updated_at);

create trigger templates_updated_at before update on public.templates
  for each row execute function public.set_updated_at();

-- A template gets its publish date the first time it is published.
create function public.set_published_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;

create trigger templates_published_at before insert or update on public.templates
  for each row execute function public.set_published_at();

-- How often each template is opened, exported and saved, a row a day. Written only through
-- record_template_event; read by the scripts that rank templates.
create table public.template_stats (
  template_id text not null references public.templates (id) on delete cascade,
  day date not null default current_date,
  opens int not null default 0,
  exports int not null default 0,
  saves int not null default 0,
  primary key (template_id, day)
);

-- Counts one open, export or save of a published template (anything else is ignored).
create function public.record_template_event(template_id text, event text) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if record_template_event.event not in ('open', 'export', 'save') then
    raise exception 'unknown template event: %', record_template_event.event using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.templates t
    where t.id = record_template_event.template_id and t.status = 'published'
  ) then
    return;
  end if;
  insert into public.template_stats as s (template_id, day, opens, exports, saves)
  values (
    record_template_event.template_id,
    current_date,
    (record_template_event.event = 'open')::int,
    (record_template_event.event = 'export')::int,
    (record_template_event.event = 'save')::int
  )
  on conflict on constraint template_stats_pkey do update set
    opens = s.opens + excluded.opens,
    exports = s.exports + excluded.exports,
    saves = s.saves + excluded.saves;
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- Favourites: the templates a user has starred (today localStorage meme_favorite_templates). Not tied
-- to the catalog by a foreign key, since Imgflip and memegen templates can be starred too.

create table public.favorites (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  template_id text not null check (template_id ~ '^[A-Za-z0-9:_.-]{1,100}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, template_id)
);

-- ---------------------------------------------------------------------------------------------------
-- Takedown requests: anyone may ask for a template to be removed; only we read them.

create table public.takedown_requests (
  id bigint generated always as identity primary key,
  template_id text references public.templates (id) on delete set null,
  claimant text not null check (char_length(claimant) between 2 and 200),
  contact text not null check (char_length(contact) between 3 and 200),
  reason text not null check (char_length(reason) between 10 and 4000),
  status text not null default 'open' check (status in ('open', 'actioned', 'rejected')),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------------
-- Row-level security

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.templates enable row level security;
alter table public.template_stats enable row level security;
alter table public.favorites enable row level security;
alter table public.takedown_requests enable row level security;

create policy "Users read their own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "Users update their own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Anyone reads categories" on public.categories
  for select to anon, authenticated using (true);

create policy "Anyone reads published templates" on public.templates
  for select to anon, authenticated using (status = 'published');

-- template_stats: no policies, so only service_role (and record_template_event) reach it.

create policy "Users read their own favourites" on public.favorites
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Users add their own favourites" on public.favorites
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users remove their own favourites" on public.favorites
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "Anyone files a takedown request" on public.takedown_requests
  for insert to anon, authenticated with check (status = 'open');

-- ---------------------------------------------------------------------------------------------------
-- Privileges: start from nothing, then grant exactly what the app needs.

revoke all on public.profiles, public.categories, public.templates, public.template_stats,
  public.favorites, public.takedown_requests from anon, authenticated;

grant select on public.categories, public.templates to anon, authenticated;
grant select, update (handle, display_name) on public.profiles to authenticated;
grant select, insert (template_id), delete on public.favorites to authenticated;
grant insert (template_id, claimant, contact, reason) on public.takedown_requests to anon, authenticated;

grant all on public.profiles, public.categories, public.templates, public.template_stats,
  public.favorites, public.takedown_requests to service_role;

revoke all on function public.set_updated_at(), public.set_published_at(),
  public.create_profile_for_new_user() from public, anon, authenticated;
revoke all on function public.record_template_event(text, text) from public;
grant execute on function public.record_template_event(text, text) to anon, authenticated, service_role;
