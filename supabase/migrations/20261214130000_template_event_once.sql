-- Template use is counted once per visitor, template, event and day.
--
-- record_template_event (20261130120000_catalog.sql) can be called by anyone with the public key, and
-- counted every call: a script calling it in a loop could put any published template at the top of
-- Trending once the ranking reads template_stats. Now each call is counted only the first time that
-- day for the visitor's network address, template and event.
--
-- The address is never stored: only a hash of it with a random salt made each day. Each day's salt and
-- hashes are deleted the next day (by the first call that day), so no hash can be traced back to an
-- address, or matched across days. Where the request carries no address (not through the API), the
-- event is counted as before.

-- The day's salt, and the hashes seen that day. Only this function reaches them.
create table public.template_event_salts (
  day date primary key,
  salt bytea not null
);

create table public.template_events_seen (
  day date not null,
  visitor bytea not null,
  template_id text not null,
  event text not null,
  primary key (day, visitor, template_id, event)
);

alter table public.template_event_salts enable row level security;
alter table public.template_events_seen enable row level security;
revoke all on public.template_event_salts, public.template_events_seen from public, anon, authenticated;
grant all on public.template_event_salts, public.template_events_seen to service_role;

-- The visitor's network address from the API request: Cloudflare's own header (which the visitor
-- can't set), else the gateway's. Null when there is none.
create function public.request_address() returns text
language sql
stable
set search_path = ''
as $$
  select nullif(coalesce(
    h ->> 'cf-connecting-ip',
    h ->> 'x-real-ip',
    trim(split_part(h ->> 'x-forwarded-for', ',', 1))
  ), '')
  from (select coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json as h) r;
$$;

revoke all on function public.request_address() from public, anon, authenticated;

create or replace function public.record_template_event(template_id text, event text) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  address text := public.request_address();
  day_salt bytea;
  inserted int;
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

  if address is not null then
    -- Yesterday's salt and hashes go.
    delete from public.template_event_salts where day < current_date;
    delete from public.template_events_seen where day < current_date;

    insert into public.template_event_salts (day, salt)
    values (current_date, uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid()))
    on conflict (day) do nothing;
    select s.salt into day_salt from public.template_event_salts s where s.day = current_date;

    insert into public.template_events_seen (day, visitor, template_id, event)
    values (current_date, sha256(day_salt || convert_to(address, 'UTF8')), record_template_event.template_id, record_template_event.event)
    on conflict do nothing;
    get diagnostics inserted = row_count;
    -- Seen today already: not counted again.
    if inserted = 0 then
      return;
    end if;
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
