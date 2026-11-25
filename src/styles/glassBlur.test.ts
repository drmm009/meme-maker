// Keeps frosted glass light enough for a phone: no backdrop blur in the app's stylesheets goes past
// 20px. A blur is redrawn every frame anything behind it moves, and its cost grows with the radius;
// past 20px the look barely changes. (Low-end phones get no blur at all: src/styles/noGlass.css.)
import { describe, it, expect } from 'vitest';

// Stylesheets read from disk, not through Vite (the tests turn CSS off, so a ?raw import comes back
// empty). The module name is a variable so typecheck, which has no Node types here, doesn't look for it.
const FS = 'node:fs';
const { readFileSync, readdirSync } = (await import(/* @vite-ignore */ FS)) as {
  readFileSync: (path: string, encoding: 'utf8') => string;
  readdirSync: (path: string, options: { recursive: true }) => string[];
};

const MAX_BLUR = 20;

const stylesheets = readdirSync('src', { recursive: true })
  .map((f) => String(f).replace(/\\/g, '/'))
  .filter((f) => f.endsWith('.css'))
  .map((f) => `src/${f}`);

describe('glass blur', () => {
  it('finds the stylesheets', () => {
    expect(stylesheets.length).toBeGreaterThan(20);
    expect(stylesheets).toContain('src/App.css');
  });

  it(`keeps every backdrop blur at ${MAX_BLUR}px or less`, () => {
    const tooBig: string[] = [];
    for (const file of stylesheets) {
      readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        const decl = line.match(/backdrop-filter\s*:([^;]*)/);
        if (!decl) return;
        for (const [, px] of decl[1].matchAll(/blur\(\s*([\d.]+)px\s*\)/g)) {
          if (Number(px) > MAX_BLUR) tooBig.push(`${file}:${i + 1} blur(${px}px)`);
        }
      });
    }
    expect(tooBig).toEqual([]);
  });
});
