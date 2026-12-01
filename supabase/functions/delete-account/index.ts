// Delete my account (the sign-in sheet's Delete account, src/services/backend/auth.ts). The signed-in
// person calls it with their own access token; it deletes that one account and nothing else: first
// their backed-up saves in the private bucket (studio/<user>/), then the account, which takes their
// profile, favourites and backup rows with it (all cascade from auth.users), then their sign-in
// records. Memes saved on their devices stay there.
//
// Runs on Supabase Edge Functions (Deno). The service-role key is provided by Supabase in the
// function's environment and the R2 key is a function secret; neither leaves the server. Deploy:
//   npx supabase functions deploy delete-account --use-api
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { corsHeaders, userPrefix } from '../_shared/studio.ts';
import { deleteObject, listKeys, studioBucket } from '../_shared/r2.ts';

Deno.serve(async (req) => {
  const cors = corsHeaders(req.headers.get('origin'));
  const reply = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'Use POST.' });

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return reply(401, { error: 'Sign in first.' });

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return reply(500, { error: 'Not set up.' });

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  // Whose token is this? Only a real, current user session gets past here.
  const { data, error } = await admin.auth.getUser(token);
  const user = data?.user;
  if (error || !user) return reply(401, { error: 'Sign in again first.' });

  // Their backed-up saves. If they can't all be deleted, the account stays, so trying again finishes it.
  const bucket = studioBucket();
  if (bucket) {
    try {
      const keys = await listKeys(bucket, userPrefix(user.id));
      for (const key of keys) await deleteObject(bucket, key);
    } catch (err) {
      console.error('delete-account files', user.id, (err as Error)?.message || err);
      return reply(500, { error: "The account couldn't be deleted." });
    }
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) {
    console.error('delete-account', user.id, deleteError.message);
    return reply(500, { error: "The account couldn't be deleted." });
  }
  // Then their sign-in records (migration 20261201120000_forget_sign_ins), including the deletion's own.
  const { error: forgetError } = await admin.rpc('forget_sign_ins', { target: user.id });
  if (forgetError) console.error('forget_sign_ins', user.id, forgetError.message);
  return reply(200, { deleted: true });
});
