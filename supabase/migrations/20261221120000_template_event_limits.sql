-- Template use: a visitor is their network, not one address, and one network counts only so much.
--
-- Since 20261214130000_template_event_once.sql each event is counted once a day per network address.
-- But a home or phone on IPv6 gets a whole /64 block (2^64 addresses), and anyone can get a /48 (65,536
-- of those blocks) from a free tunnel service; picking a new address for each call made every call a new
-- visitor, so one person could still count a template up as often as they liked, adding a row to
-- template_events_seen each time. Now:
--   - a visitor is an IPv4 address or an IPv6 /64 (as the AI Worker's limits count them,
--     cloudflare/ai-worker/src/limits.ts), and an IPv4 address written as IPv6 is that IPv4 address;
--   - one wider network (an IPv4 /24 or an IPv6 /48) counts each template and event at most 50 times a
--     day, however many visitors it holds. That also bounds the rows it can add.
-- Past either limit a call still succeeds; it just isn't counted. Trending isn't ranked on these stats
-- yet (templates.editorial_score ranks it), so this keeps the numbers usable for when it is.

-- The network `address` is in: its first `v4_bits` for IPv4, its first `v6_bits` for IPv6. An IPv4
-- address written as IPv6 (::ffff:a.b.c.d) counts as IPv4. Text that isn't an address is returned as is.
create function public.address_network(address text, v4_bits int, v6_bits int) returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  a inet;
begin
  begin
    a := host(address::inet)::inet;
  exception when others then
    return address;
  end;
  if family(a) = 6 and a <<= '::ffff:0.0.0.0/96'::inet then
    a := '0.0.0.0'::inet + (a - '::ffff:0.0.0.0'::inet);
  end if;
  return host(network(set_masklen(a, case when family(a) = 4 then v4_bits else v6_bits end)));
end;
$$;

revoke all on function public.address_network(text, int, int) from public, anon, authenticated;

-- The wider network of each visitor seen today (a salted hash, like `visitor`). Older rows have none and
-- go tomorrow.
alter table public.template_events_seen add column network bytea;
create index template_events_seen_network on public.template_events_seen (day, network, template_id, event);

create or replace function public.record_template_event(template_id text, event text) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  address text := public.request_address();
  day_salt bytea;
  visitor_hash bytea;
  network_hash bytea;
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
    visitor_hash := sha256(day_salt || convert_to('visitor ' || public.address_network(address, 32, 64), 'UTF8'));
    network_hash := sha256(day_salt || convert_to('network ' || public.address_network(address, 24, 48), 'UTF8'));

    -- This network has counted this template and event 50 times today: no more.
    if (
      select count(*) from public.template_events_seen s
      where s.day = current_date and s.network = network_hash
        and s.template_id = record_template_event.template_id and s.event = record_template_event.event
    ) >= 50 then
      return;
    end if;

    insert into public.template_events_seen (day, visitor, network, template_id, event)
    values (current_date, visitor_hash, network_hash, record_template_event.template_id, record_template_event.event)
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
