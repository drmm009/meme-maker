import { describe, expect, it } from 'vitest';

// The module name is a variable so typecheck, which has no Node types here, doesn't look for it (as typeScale.test.ts).
interface Entry { name: string; isDirectory: () => boolean }
const FS = 'node:fs';
const { readFileSync, readdirSync } = (await import(/* @vite-ignore */ FS)) as {
  readFileSync: (path: string, encoding: 'utf8') => string;
  readdirSync: (path: string, options: { withFileTypes: true }) => Entry[];
};

/* The editors' light colours are var(--lt-x, dark) (components/ui/ui.css): a name that theme.css doesn't define would
   quietly stay dark in the light theme, and one defined for the dark theme too would change that. */
const src = 'src'; // from the project root, where the tests run
const cssFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return cssFiles(path);
    return entry.name.endsWith('.css') ? [path] : [];
  });
const read = (path: string) => readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

const theme = read(`${src}/styles/theme.css`);
const light = [...theme.matchAll(/:root\[data-theme='light'\]\s*\{([^}]*)\}/g)].map((m) => m[1]).join('');
const defined = new Set([...light.matchAll(/(--lt-[\w-]+)\s*:/g)].map((m) => m[1]));

describe('light theme of the editors', () => {
  it('defines every --lt token the stylesheets use, and no others', () => {
    const used = new Set(cssFiles(src).flatMap((path) => [...read(path).matchAll(/var\(\s*(--lt-[\w-]+)/g)].map((m) => m[1])));
    expect([...used].sort()).toEqual([...defined].sort());
  });

  it('gives each use its dark colour', () => {
    const bare = cssFiles(src).flatMap((path) => [...read(path).matchAll(/var\(\s*--lt-[\w-]+\s*\)/g)].map((m) => `${path}: ${m[0]}`));
    expect(bare).toEqual([]);
  });

  it('sets the tokens in the light theme only', () => {
    const everywhere = cssFiles(src).flatMap((path) => [...read(path).matchAll(/--lt-[\w-]+\s*:/g)]);
    expect(everywhere).toHaveLength(defined.size);
  });
});
