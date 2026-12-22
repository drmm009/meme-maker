// What the app loads before Home shows: every module main.tsx reaches through static imports (dynamic
// import() starts a chunk of its own, loaded later). The editors' data and drawing code stay out of it,
// so Home doesn't wait for code only the editors use.
import { describe, it, expect } from 'vitest';

// Read from disk, paths from the project root (where the tests run). The module names are variables
// so typecheck, which has no Node types here, doesn't look for them (as styles/typeScale.test.ts).
const FS = 'node:fs';
const PATH = 'node:path';
const { existsSync, readFileSync, statSync } = (await import(/* @vite-ignore */ FS)) as {
  existsSync: (path: string) => boolean;
  readFileSync: (path: string, encoding: 'utf8') => string;
  statSync: (path: string) => { isFile: () => boolean };
};
const { dirname, relative, resolve } = (await import(/* @vite-ignore */ PATH)) as {
  dirname: (path: string) => string;
  relative: (from: string, to: string) => string;
  resolve: (...paths: string[]) => string;
};

const ROOT = resolve('.');
const EXTENSIONS = ['', '.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx', '/index.js', '/index.jsx'];
// `import … from '…'`, `export … from '…'` and `import '…'`, but not `import type` / `export type`.
const STATIC_IMPORT = /^\s*(import|export)\s+(?!type\s)(?:[^'";]*?\sfrom\s*)?['"]([^'"]+)['"]/gm;

function resolveImport(from: string, spec: string): string | null {
  if (!spec.startsWith('.')) return null;
  const base = resolve(dirname(from), spec);
  for (const ext of EXTENSIONS) {
    const path = base + ext;
    if (existsSync(path) && statSync(path).isFile()) return path;
  }
  return null;
}

function staticGraph(entry: string): Set<string> {
  const seen = new Set<string>();
  const queue = [resolve(ROOT, entry)];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file) || !/\.[jt]sx?$/.test(file)) continue;
    seen.add(file);
    for (const [, , spec] of readFileSync(file, 'utf8').matchAll(STATIC_IMPORT)) {
      const dep = resolveImport(file, spec);
      if (dep) queue.push(dep);
    }
  }
  return new Set([...seen].map((f) => relative(ROOT, f).replace(/\\/g, '/')));
}

describe("Home's first load", () => {
  const home = staticGraph('src/main.tsx');

  it('reaches the app itself', () => {
    expect(home).toContain('src/App.tsx');
    expect(home).toContain('src/components/editor/makerStarts.ts');
  });

  it.each([
    ['the sticker library', 'src/data/memeStickers.ts'],
    ['the emoji list', 'src/data/stickers.ts'],
    ['the media pickers', 'src/components/editor/panels/mediaPickers.ts'],
    ['the caption layout', 'src/components/canvas/layout/canvasLayout.ts'],
    ['the WhatsApp card drawing', 'src/components/canvas/draw/socialCards/whatsapp.ts'],
    ['the Stickers maker', 'src/components/editor/stickerMaker.ts'],
    ['the AI Meme maker', 'src/components/editor/aiMeme.ts'],
    ['the photo filters', 'src/data/photoFilters.ts'],
    ['the video project format', 'src/model/videoProject.ts'],
    ['the sound effects', 'src/data/soundEffects.ts'],
    ['the video filters', 'src/utils/clipFilters.ts'],
  ])('leaves out %s', (_name, file) => {
    expect(existsSync(resolve(ROOT, file))).toBe(true);
    expect(home).not.toContain(file);
  });
});
