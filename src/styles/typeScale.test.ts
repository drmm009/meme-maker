// Keeps text on the app's one type scale (styles/theme.css --fs-*). Every font-size in the stylesheets
// listed here must be a step of the scale (var(--fs-*), or the editor's names for them, var(--ui-fs-*)),
// a page title growing fluidly up to a step (clamp(min, …, step), min no less than the step below), a
// keyword such as inherit, or text
// drawn inside a picture, marked so on its line (/* type-scale: art … */). Stylesheets join the list
// as they move onto the scale.
import { describe, it, expect } from 'vitest';

// A stylesheet's text, read from disk (paths from the project root, where the tests run). Not through
// Vite: the tests turn CSS off, so a ?raw import of a stylesheet comes back empty. The module name is
// a variable so typecheck, which has no Node types here, doesn't look for it.
const FS = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ FS)) as { readFileSync: (path: string, encoding: 'utf8') => string };
const sheet = (file: string): string => {
  const css = readFileSync(file, 'utf8');
  if (!css.trim()) throw new Error(`${file} is empty`);
  return css;
};

const STEPS = [12, 13, 15, 17, 22, 34, 60];

const ON_SCALE = [
  'src/App.css',
  'src/components/crashScreen.css',
  'src/components/pages/templateSources.css',
  'src/components/canvas/pictureFailed.css',
  'src/styles/core.css',
  'src/components/TemplateDiscovery.css',
  'src/components/home/heroBento.css',
  'src/components/home/homeTools.css',
  'src/components/ExploreView.css',
  'src/components/pages/categoryChips.css',
  'src/components/MyGallery.css',
  'src/components/studioAccountCard.css',
  'src/components/studioBackupSheet.css',
  'src/components/accountSheet.css',
  'src/components/makerSheet.css',
  'src/components/pages/iosLook.css',
  'src/components/pages/pageLoader.css',
  'src/components/pages/templateShelf.css',
  'src/components/CustomLayoutBuilder.css',
  'src/components/creatorSheet.css',
  'src/components/NotificationsModal.css',
  'src/components/CreditsModal.css',
  'src/components/editor/panels/textWriter.css',
  'src/components/BottomSheet.css',
  'src/components/makers/makerPage.css',
  'src/components/makers/makerArt.css',
  'src/components/makers/pickerSheet.css',
  'src/components/gif-maker/gifMaker.css',
  'src/components/editor/panels/aiMemePage.css',
  'src/components/editor/panels/aiMemeStudio.css',
  'src/components/editor/panels/faceSwap.css',
  'src/components/editor/panels/stickerStudioPage.css',
  'src/components/editor/panels/libraryLook.css',
  'src/components/editor/tools/toolArt.css',
  'src/components/editor/tools/memeWords.css',
  'src/components/ui/canvasStartPrompt.css',
];

const KEYWORDS = new Set(['inherit', 'initial', 'unset', '0', '1em', '100%']);

export function offScale(css: string): string[] {
  const bad: string[] = [];
  css.split(/\r?\n/).forEach((line, i) => {
    for (const m of line.matchAll(/font-size:\s*([^;]+);/g)) {
      const value = m[1].replace(/\s*!important\s*$/, '').trim();
      if (/^var\(--(ui-)?fs-[a-z0-9]+(,\s*\d+px)?\)$/.test(value)) continue;
      if (KEYWORDS.has(value)) continue;
      if (line.includes('type-scale: art')) continue;
      // A page title growing fluidly up to a step, from no less than the step below it.
      const clamp = value.match(/^clamp\((\d+)px,[^,]+,\s*(\d+)px\)$/);
      if (clamp) {
        const [min, max] = [Number(clamp[1]), Number(clamp[2])];
        const at = STEPS.indexOf(max);
        if (at > 0 && min >= STEPS[at - 1] && min <= max) continue;
      }
      bad.push(`${i + 1}: ${value}`);
    }
  });
  return bad;
}

describe('type scale', () => {
  it('has the steps the stylesheets use', () => {
    const theme = sheet('src/styles/theme.css');
    const defined = [...theme.matchAll(/--fs-[a-z0-9]+:\s*(\d+)px/g)].map((m) => Number(m[1]));
    expect(defined).toEqual(STEPS);
  });

  it('allows the scale, fluid titles between steps, keywords and marked picture text, nothing else', () => {
    expect(offScale('a { font-size: var(--fs-sm); }')).toEqual([]);
    expect(offScale('a { font-size: var(--ui-fs-body, 15px) !important; }')).toEqual([]);
    expect(offScale('h1 { font-size: clamp(28px, 7.4vw, 34px); }')).toEqual([]);
    expect(offScale('b { font-size: 8px; } /* type-scale: art (drawn) */')).toEqual([]);
    expect(
      offScale(
        'a { font-size: 13.5px; }\nb { font-size: 0.8rem; }\nc { font-size: clamp(14px, 3vw, 31px); }\nd { font-size: clamp(14px, 3vw, 34px); }\ne { font-size: 14px; }'
      )
    ).toEqual(['1: 13.5px', '2: 0.8rem', '3: clamp(14px, 3vw, 31px)', '4: clamp(14px, 3vw, 34px)', '5: 14px']);
  });

  for (const file of ON_SCALE) {
    it(`keeps ${file} on the scale`, () => {
      expect(offScale(sheet(file))).toEqual([]);
    });
  }
});
