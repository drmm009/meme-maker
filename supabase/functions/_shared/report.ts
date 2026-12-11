// "Report a template" (public/report/, the report-template Edge Function): what a report must hold,
// and the email it sends to support@. Plain TypeScript, tested in supabase/tests/reportRules.test.ts.

export interface Report {
  templateRef: string | null;
  templateName: string;
  claimant: string;
  contact: string;
  reason: string;
  rightsHolder: boolean;
  token: string;
}

const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');
// One line of text: line breaks and other control characters become spaces, so what someone types can't
// add lines of its own to the email (a subject with a line break can be refused, or read as headers).
const line = (v: unknown, max: number): string =>
  (typeof v === 'string' ? v.replace(/[\p{Cc}\s]+/gu, ' ').trim().slice(0, max) : '');
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const REF = /^[A-Za-z0-9:_./-]{1,200}$/;

// A report from the form's JSON, or what's wrong with it (shown to the person).
export function readReport(body: unknown): Report | string {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const report: Report = {
    templateRef: REF.test(text(b.templateRef, 200)) ? text(b.templateRef, 200) : null,
    templateName: line(b.templateName, 200),
    claimant: line(b.claimant, 200),
    contact: line(b.contact, 200),
    reason: text(b.reason, 4000),
    rightsHolder: b.rightsHolder === true,
    token: text(b.token, 2048),
  };
  if (!report.templateName && !report.templateRef) return 'Say which template or picture you mean.';
  if (report.claimant.length < 2) return 'Please give your name or your organisation’s.';
  if (!EMAIL.test(report.contact)) return 'Please give an email address we can reply to.';
  if (report.reason.length < 10) return 'Please tell us a little more about why (at least 10 characters).';
  if (!report.token) return 'Please complete the check that you’re not a robot.';
  return report;
}

// The hostnames a Turnstile pass may come from (the widget's own list: memelime.com and localhost).
export const turnstileHostOk = (hostname: unknown): boolean =>
  typeof hostname === 'string' && (hostname === 'memelime.com' || hostname === 'www.memelime.com' || hostname === 'localhost');

// The email to support@ (plain text; Reply goes to the person who reported).
export function reportEmail(r: Report, id: number | string): { subject: string; text: string } {
  const what = r.templateName || r.templateRef || 'a template';
  return {
    subject: `Takedown request #${id}: ${what}`.slice(0, 180),
    text: [
      `A takedown request was filed on memelime.com/report (#${id}).`,
      '',
      `Template: ${r.templateName || '(not named)'}`,
      `Template id: ${r.templateRef || '(not given)'}`,
      `From: ${r.claimant} <${r.contact}>`,
      `Says they hold the rights or act for the holder: ${r.rightsHolder ? 'yes' : 'no'}`,
      '',
      'Why:',
      r.reason,
      '',
      'Reply to this email to answer them. Mark it done in Supabase (takedown_requests: status actioned or rejected).',
    ].join('\n'),
  };
}
