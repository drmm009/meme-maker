-- Delete my account also forgets the person's sign-in records. Supabase Auth keeps a record of each
-- sign-in, sign-out and token refresh (with the IP address used) in auth.audit_log_entries, and these
-- don't expire on their own. supabase/functions/delete-account calls this right after deleting the
-- account, so the records of that person (as the one acting, or as the account acted on, such as the
-- deletion itself) go too. Only the server (service_role) may call it.
create function public.forget_sign_ins(target uuid)
returns integer
language sql
security definer
set search_path = ''
as $$
  with gone as (
    delete from auth.audit_log_entries
    where payload ->> 'actor_id' = target::text
       or payload -> 'traits' ->> 'user_id' = target::text
    returning 1
  )
  select count(*)::integer from gone;
$$;

revoke all on function public.forget_sign_ins(uuid) from public, anon, authenticated;
grant execute on function public.forget_sign_ins(uuid) to service_role;
