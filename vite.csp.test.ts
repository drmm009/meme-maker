// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { withCsp } from './vite.csp';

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
