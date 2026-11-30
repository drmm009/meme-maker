// A stand-in for the Supabase database, so the migrations and their access rules are tested in
// `npm test` without Docker: PGlite (Postgres compiled to WebAssembly) with the few parts of Supabase
// the migrations lean on (the anon, authenticated and service_role roles, auth.users, its sign-in
// records in auth.audit_log_entries, and auth.uid()),
// then every file in supabase/migrations, in order.
import { PGlite } from '@electric-sql/pglite';

const migrations = import.meta.glob('../migrations/*.sql', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

const SUPABASE_STUB = `
  create role anon nologin noinherit;
  create role authenticated nologin noinherit;
  create role service_role nologin noinherit bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  -- Supabase Auth's record of sign-ins (the real table has a few more columns).
  create table auth.audit_log_entries (id uuid primary key default gen_random_uuid(), payload json, ip_address varchar(64) not null default '', created_at timestamptz default now());
  -- Supabase reads the signed-in user from the request's token; here a setting stands in for it.
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema public, auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
`;

export type DbRole = 'anon' | 'authenticated' | 'service_role' | 'postgres';

export async function openTestDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);
  for (const name of Object.keys(migrations).sort()) await db.exec(migrations[name]);
  return db;
}

// Acts as `role` from here on: anon (signed out), authenticated as `userId`, service_role (our
// scripts), or postgres (the owner, for setting up and checking).
export async function actAs(db: PGlite, role: DbRole, userId = ''): Promise<void> {
  await db.exec('reset role');
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [userId]);
  if (role !== 'postgres') await db.exec(`set role ${role}`);
}
