// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { withCsp, withFrameGuard } from './vite.csp';

const page = (head: string) => `<!doctype html><html><head>\n<meta charset="UTF-8" />\n${head}</head><body></body></html>`;

describe('withCsp', () => {
  it('puts the policy before any script, and refuses inline scripts it has not hashed', async () => {
    const html = await withCsp(page('<script src="./a.js"></script>'));
    expect(html.indexOf('Content-Security-Policy')).toBeLessThan(html.indexOf('<script'));
    const scripts = /script-src ([^;]+)/.exec(html)?.[1] || '';
    expect(scripts).not.toMatch(/unsafe-inline|'unsafe-eval'|https:( |$)|sha256/);
    expect(html).toContain("object-src 'none'");
  });

  it("allows the page's own inline scripts by their hash, whatever line breaks the file has", async () => {
    // printf '\nalert(1)\n' | openssl dgst -sha256 -binary | base64
    const hash = "'sha256-J8+4/wmqNoqVGih0Xof49bzVEIwR8aHhR5HvZK1wlzY='";
    for (const nl of ['\n', '\r\n']) {
      expect(await withCsp(page(`<script>${nl}alert(1)${nl}</script><script type="application/ld+json">{}</script>`))).toMatch(
        new RegExp(`script-src [^;]*${hash.replace(/[+/]/g, '\\$&')};`),
      );
    }
  });

  it('fails the build for a page it cannot protect', async () => {
    await expect(withCsp('<html></html>')).rejects.toThrow(/charset/);
  });
});

describe('withFrameGuard', () => {
  it('hides the page until its script finds it is the top window, and the policy allows that script', async () => {
    const html = await withCsp(withFrameGuard(page('<script src="./a.js"></script>')));
    const at = (s: string) => html.indexOf(s);
    expect(at('Content-Security-Policy')).toBeLessThan(at('frame-guard'));
    expect(at('id="frame-guard"')).toBeLessThan(at('src="./a.js"'));
    const guard = /<script>([^<]*frame-guard[^<]*)<\/script>/.exec(html)?.[1] || '';
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(guard));
    const hash = btoa(String.fromCharCode(...new Uint8Array(digest)));
    expect(/script-src ([^;]+)/.exec(html)?.[1]).toContain(`'sha256-${hash}'`);
  });

  it('shows itself as the top window, and takes the tab from a frame', async () => {
    const html = withFrameGuard(page(''));
    const guard = /<script>([^<]*frame-guard[^<]*)<\/script>/.exec(html)?.[1] || '';
    const run = (framed: boolean) => {
      const removed: string[] = [];
      const self = { location: { href: 'https://memelime.com/#editor' } };
      const top = framed ? { location: 'https://evil.example/' as unknown } : self;
      const document = { getElementById: (id: string) => ({ remove: () => removed.push(id) }) };
      new Function('window', 'document', guard)({ top, self }, document);
      return { removed, top };
    };
    expect(run(false).removed).toEqual(['frame-guard']);
    const framed = run(true);
    expect(framed.removed).toEqual([]);
    expect(framed.top.location).toBe('https://memelime.com/#editor');
  });

  it('fails the build for a page it cannot guard', () => {
    expect(() => withFrameGuard('<html></html>')).toThrow(/charset/);
  });
});
