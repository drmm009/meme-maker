-- "Report a template" (public/report/, through the report-template Edge Function). A report can be
-- about anything MemeLime shows, not just its own catalog (an Imgflip or memegen template, a clip, a
-- sticker), so it names the template by any id and its name; template_id still links a catalog
-- template when it is one. Reports now arrive only through the function, which checks Cloudflare
-- Turnstile first and emails each one to support@: the app may no longer write here directly.
alter table public.takedown_requests
  add column template_ref text check (char_length(template_ref) <= 200),
  add column template_name text check (char_length(template_name) <= 200),
  add column rights_holder boolean not null default false;

drop policy "Anyone files a takedown request" on public.takedown_requests;
revoke insert on public.takedown_requests from anon, authenticated;
