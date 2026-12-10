-- Admins may delete a template for good, from the admin page's Delete (src/components/admin/), which
-- asks the Worker (cloudflare/ai-worker, DELETE /admin/template): it deletes the row with the
-- admin's own sign-in, under this rule, then the template's files from our storage. Its daily
-- stats go with it (on delete cascade); a takedown request about it keeps its record, without the
-- link (on delete set null). Hiding (status 'retired') is still the way to take one out for now.

create policy "Admins delete templates" on public.templates
  for delete to authenticated using ((select public.is_admin()));

grant delete on public.templates to authenticated;
