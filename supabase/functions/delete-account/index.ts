// Delete my account (the sign-in sheet's Delete account, src/services/backend/auth.ts). The signed-in
// person calls it with their own access token; it deletes that one account and nothing else. Their
// profile and favourites go with it (both cascade from auth.users), then their sign-in records.
// Memes saved on their device are never on the server, so they stay.
//
// Runs on Supabase Edge Functions (Deno). The service-role key is provided by Supabase in the
// function's environment; it never leaves the server. Deploy:
//   npx supabase functions deploy delete-account --use-api
import { createClient } from 'jsr:@supabase/supabase-js@2';

const ORIGINS = new Set([
  'https://memelime.com',
  'https://www.memelime.com',
  'https://localhost',
  'capacitor://localhost',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
]);

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') || '';
  return {
    'Access-Control-Allow-Origin': ORIGINS.has(origin) ? origin : 'https://memelime.com',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function reply(req: Request, status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(req), 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== 'POST') return reply(req, 405, { error: 'Use POST.' });

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return reply(req, 401, { error: 'Sign in first.' });

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return reply(req, 500, { error: 'Not set up.' });

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  // Whose token is this? Only a real, current user session gets past here.
  const { data, error } = await admin.auth.getUser(token);
  const user = data?.user;
  if (error || !user) return reply(req, 401, { error: 'Sign in again first.' });

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) {
    console.error('delete-account', user.id, deleteError.message);
    return reply(req, 500, { error: "The account couldn't be deleted." });
  }
  // Then their sign-in records (migration 20261201120000_forget_sign_ins), including the deletion's own.
  const { error: forgetError } = await admin.rpc('forget_sign_ins', { target: user.id });
  if (forgetError) console.error('forget_sign_ins', user.id, forgetError.message);
  return reply(req, 200, { deleted: true });
});
