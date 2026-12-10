-- Admins: the accounts that may add templates to the catalog, and rename, re-file, rank, hide and
-- show them, from the app's admin page (src/components/admin/), signed in as themselves.
--
-- The list is ours alone (service_role, the dashboard's SQL editor): nobody in the app can read it
-- or add to it. To make someone an admin:
--   insert into public.admins (user_id) select id from auth.users where email = '<their email>';
--
-- Being on it lets an account, with its own sign-in, see every template whatever its status, add
-- templates and change them (never delete them: a template is hidden by setting it 'retired').
-- Their pictures and clips go to our storage through the Worker (cloudflare/ai-worker, PUT
-- /admin/upload), which asks is_admin() with the same sign-in before it stores anything.

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);

alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;
grant all on public.admins to service_role;

-- Whether the signed-in account is an admin (false for anyone else, and when signed out).
create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated, service_role;

create policy "Admins read every template" on public.templates
  for select to authenticated using ((select public.is_admin()));
create policy "Admins add templates" on public.templates
  for insert to authenticated with check ((select public.is_admin()));
create policy "Admins change templates" on public.templates
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Row-level security above decides whose insert or update goes through; everyone else's changes
-- nothing. Delete stays with service_role.
grant insert, update on public.templates to authenticated;
