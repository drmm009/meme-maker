// Keeps registered CSS @property names global-safe: once a lazy stylesheet registers
// `@property --h { initial-value: 0px }`, `var(--h, var(--tall))` anywhere else in the app stops
// falling back and resolves to `0px` (which once collapsed Home's maker cards after opening
// Choose Canvas Layout). Every `@property` must carry a component prefix and stay unique.
import { describe, it, expect } from 'vitest';

// Stylesheets read from disk, not through Vite (tests turn CSS off). Variable name keeps typecheck happy.
const FS = 'node:fs';
const { readFileSync, readdirSync } = (await import(/* @vite-ignore */ FS)) as {
  readFileSync: (path: string, encoding: 'utf8') => string;
  readdirSync: (path: string, options: { recursive: true }) => string[];
};

const stylesheets = readdirSync('src', { recursive: true })
  .map((f) => String(f).replace(/\\/g, '/'))
  .filter((f) => f.endsWith('.css'))
  .map((f) => `src/${f}`);

const registeredProps = stylesheets.flatMap((file) => {
  const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  return [...css.matchAll(/@property\s+(--[a-zA-Z0-9_-]+)/g)].map(([, name]) => ({ file, name }));
});

describe('registered CSS @property names', () => {
  it('finds the stylesheets and registered properties', () => {
    expect(stylesheets).toContain('src/components/CustomLayoutBuilder.css');
    expect(registeredProps.length).toBeGreaterThanOrEqual(1);
  });

  it('gives every @property a component prefix (e.g. --clb-h, not --h)', () => {
    const short = registeredProps.filter(({ name }) => !/^--[a-z0-9]{2,}-[a-z0-9-]+$/i.test(name));
    expect(short).toEqual([]);
  });

  it('never registers the same @property name twice', () => {
    const seen = new Map<string, string>();
    const dupes: string[] = [];
    for (const { file, name } of registeredProps) {
      const prev = seen.get(name);
      if (prev) dupes.push(`${name}: ${prev} and ${file}`);
      else seen.set(name, file);
    }
    expect(dupes).toEqual([]);
  });
});
