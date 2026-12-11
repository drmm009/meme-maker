// @vitest-environment node
// "Report a template"'s rules (supabase/functions/_shared/report.ts), as the Edge Function applies them.
import { describe, expect, it } from 'vitest';
import { readReport, reportEmail, turnstileHostOk } from '../functions/_shared/report';

const good = {
  templateRef: 'imgflip-181913649',
  templateName: '  Drake Hotline Bling ',
  claimant: 'Rights Owner Ltd',
  contact: 'legal@example.com',
  reason: 'This picture is ours and is used without a licence.',
  rightsHolder: true,
  token: 'turnstile-token',
};

describe('readReport', () => {
  it('takes a complete report, trimmed', () => {
    expect(readReport(good)).toEqual({ ...good, templateName: 'Drake Hotline Bling' });
  });

  it('says what is missing, in words a person can act on', () => {
    expect(readReport({ ...good, templateRef: '', templateName: '' })).toMatch(/which template/);
    expect(readReport({ ...good, claimant: 'A' })).toMatch(/your name/);
    expect(readReport({ ...good, contact: 'not an email' })).toMatch(/email address/);
    expect(readReport({ ...good, reason: 'short' })).toMatch(/at least 10/);
    expect(readReport({ ...good, token: '' })).toMatch(/robot/);
    expect(readReport(null)).toMatch(/which template/);
  });

  it('keeps an odd template id out, but still takes the report by name', () => {
    const r = readReport({ ...good, templateRef: 'has spaces <b>' });
    expect(typeof r !== 'string' && r.templateRef).toBe(null);
    expect(readReport({ ...good, rightsHolder: 'yes' })).toMatchObject({ rightsHolder: false });
  });
});

describe('turnstileHostOk', () => {
  it('accepts only the widget\'s own sites', () => {
    expect(turnstileHostOk('memelime.com')).toBe(true);
    expect(turnstileHostOk('localhost')).toBe(true);
    expect(turnstileHostOk('evil.example')).toBe(false);
    expect(turnstileHostOk(undefined)).toBe(false);
  });
});

describe('reportEmail', () => {
  it('keeps each detail on one line, and the reason as it was written', () => {
    const r = readReport({ ...good, templateName: 'Cat\r\nBcc: x@evil.example\u2028\u0000 meme', claimant: 'A\nB', reason: 'First line\nSecond line' });
    if (typeof r === 'string') throw new Error(r);
    expect(reportEmail(r, 7).subject).toBe('Takedown request #7: Cat Bcc: x@evil.example meme');
    expect(r.claimant).toBe('A B');
    expect(r.reason).toBe('First line\nSecond line');
    expect(readReport({ ...good, contact: 'a@example.com\nBcc: b@example.com' })).toMatch(/email address/);
  });

  it('says what was reported, by whom, and how to answer', () => {
    const r = readReport(good);
    if (typeof r === 'string') throw new Error(r);
    const mail = reportEmail(r, 7);
    expect(mail.subject).toBe('Takedown request #7: Drake Hotline Bling');
    expect(mail.text).toContain('From: Rights Owner Ltd <legal@example.com>');
    expect(mail.text).toContain('act for the holder: yes');
    expect(mail.text).toContain('This picture is ours');
  });
});
