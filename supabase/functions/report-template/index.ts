// "Report a template" (public/report/index.html). Anyone may call it, signed in or not (deployed with
// --no-verify-jwt). It checks the Cloudflare Turnstile token first, so scripts can't flood it, then
// saves the report in takedown_requests (only this function may write there) and emails it to
// support@memelime.com through Resend, with Reply-To set to the person who reported.
//
// Secrets (Supabase > Edge Functions > Secrets): TURNSTILE_SECRET_KEY (the widget's secret, the same
// one as in Attack Protection) and RESEND_API_KEY (a sending key; without it the report is saved
// but not emailed). Deploy: npx supabase functions deploy report-template --use-api --no-verify-jwt
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/studio.ts';
import { readReport, reportEmail, turnstileHostOk } from '../_shared/report.ts';

Deno.serve(async (req) => {
  const cors = corsHeaders(req.headers.get('origin'));
  const reply = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'Use POST.' });

  const report = readReport(await req.json().catch(() => null));
  if (typeof report === 'string') return reply(400, { error: report });

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  // (Trimmed: a space or line break pasted along with the secret makes Cloudflare refuse every check.)
  const turnstileSecret = Deno.env.get('TURNSTILE_SECRET_KEY')?.replace(/\s+/g, '');
  if (!url || !serviceKey || !turnstileSecret) return reply(503, { error: 'Reporting is not set up yet. Please email support@memelime.com.' });

  // Is this a person? (Cloudflare checks the token; it works once, for a few minutes.)
  const form = new FormData();
  form.append('secret', turnstileSecret);
  form.append('response', report.token);
  const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (ip) form.append('remoteip', ip);
  const check = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form })
    .then((r) => r.json())
    .catch(() => null);
  if (!check?.success || !turnstileHostOk(check.hostname)) {
    // Cloudflare's reason codes (such as invalid-input-secret or timeout-or-duplicate) say nothing
    // private and tell us what to fix.
    const codes: string[] = Array.isArray(check?.['error-codes']) ? check['error-codes'] : [];
    const why = check?.success ? `unexpected-hostname` : codes.join(',') || 'no-answer';
    console.error('report-template turnstile', why);
    return reply(403, { error: 'Couldn’t check that you’re not a robot. Please try again.', code: why });
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  // Link one of MemeLime's own templates when the id is one.
  let templateId: string | null = null;
  if (report.templateRef) {
    const { data } = await admin.from('templates').select('id').eq('id', report.templateRef).maybeSingle();
    templateId = (data as { id: string } | null)?.id ?? null;
  }
  const { data: saved, error } = await admin
    .from('takedown_requests')
    .insert({
      template_id: templateId,
      template_ref: report.templateRef,
      template_name: report.templateName || null,
      claimant: report.claimant,
      contact: report.contact,
      reason: report.reason,
      rights_holder: report.rightsHolder,
    })
    .select('id')
    .single();
  if (error || !saved) {
    console.error('report-template insert', error?.message);
    return reply(500, { error: 'Your report couldn’t be saved. Please email support@memelime.com.' });
  }
  const id = (saved as { id: number }).id;

  const resendKey = Deno.env.get('RESEND_API_KEY');
  if (resendKey) {
    const mail = reportEmail(report, id);
    const sent = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'MemeLime reports <no-reply@memelime.com>',
        to: ['support@memelime.com'],
        reply_to: report.contact,
        subject: mail.subject,
        text: mail.text,
      }),
    }).catch(() => null);
    if (!sent?.ok) console.error('report-template email', id, sent?.status);
  }
  return reply(200, { ok: true, id });
});
