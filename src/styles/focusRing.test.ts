// Keeps the keyboard's focus ring on the pages: whoever moves by keyboard must see which button is next.
// A rule in App.css once forced every button's outline off, to stop the blue ring a click left, and every
// page's own ring went with it, unseen. A forced `outline: none` may only be for a click or a tap (:active,
// or focus that isn't :focus-visible) or for a touch screen. (The editors' fields have their own frames.)
import { describe, it, expect } from 'vitest';

// Stylesheets read from disk, not through Vite (the tests turn CSS off, so a ?raw import comes back
// empty). The module name is a variable so typecheck, which has no Node types here, doesn't look for it.
const FS = 'node:fs';
const { readFileSync, readdirSync } = (await import(/* @vite-ignore */ FS)) as {
  readFileSync: (path: string, encoding: 'utf8') => string;
  readdirSync: (path: string, options: { recursive: true }) => string[];
};

const stylesheets = readdirSync('src', { recursive: true })
  .map((f) => String(f).replace(/\\/g, '/'))
  .filter((f) => f.endsWith('.css') && !f.startsWith('components/editor/'))
  .map((f) => `src/${f}`);

const TOUCH_ONLY = /@media \(hover: none\) and \(pointer: coarse\) \{(?:[^{}]*\{[^{}]*\})*\s*\}/g;

/** The selectors whose outline a stylesheet forces off for the keyboard too. */
export function ringless(css: string): string[] {
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(TOUCH_ONLY, '');
  return [...rules.matchAll(/([^{}]*)\{([^{}]*)\}/g)]
    .filter(([, , body]) => /(^|[;\s])outline:\s*(none|0)\s*!important/.test(body))
    .flatMap(([, selectors]) => selectors.split(/,(?![^(]*\))/).map((s) => s.trim()))
    .filter((s) => !s.includes(':active') && !s.includes(':not(:focus-visible)'));
}

describe('focus ring', () => {
  it('is not forced off a button for the keyboard', () => {
    expect(stylesheets).toContain('src/App.css');
    const bad = stylesheets.flatMap((file) => ringless(readFileSync(file, 'utf8')).map((s) => `${file}: ${s}`));
    expect(bad).toEqual([]);
  });

  it('is there for every button outside the editors', () => {
    const css = readFileSync('src/App.css', 'utf8');
    const rule = css.match(/(?:^|\n)button:focus-visible:not\(:where\(\.ui-theme \*\)\),[^{}]*\{([^{}]*)\}/);
    expect(rule?.[1]).toMatch(/outline: 2px solid var\(--accent-text\);/);
  });

  it('would notice one that takes it away, but not a click, a tap or a touch screen', () => {
    expect(ringless('button:not(:where(.x *, .y *)), .btn:focus { outline: none !important; }')).toEqual([
      'button:not(:where(.x *, .y *))',
      '.btn:focus',
    ]);
    expect(ringless('a:active, a:focus:not(:focus-visible) { outline: none !important; }')).toEqual([]);
    expect(ringless('@media (hover: none) and (pointer: coarse) {\n  a:focus-visible {\n    outline: none !important;\n  }\n}')).toEqual([]);
  });
});
