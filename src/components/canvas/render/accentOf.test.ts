// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { THEME_CORAL, accentOf } from './handles';

describe('accentOf', () => {
  it('is the app orange, or the colour of the maker whose screen the canvas is on', () => {
    const plain = document.createElement('canvas');
    expect(accentOf({ canvas: plain })).toBe(THEME_CORAL);

    // The stylesheet gives a maker's screen its colours (makers/makerColours.css); here, set by hand.
    const screen = document.createElement('div');
    screen.dataset.maker = 'stickers';
    screen.style.setProperty('--mk-mid', '#15ab83');
    const inMaker = document.createElement('canvas');
    screen.appendChild(inMaker);
    document.body.appendChild(screen);
    expect(accentOf({ canvas: inMaker })).toBe('#15ab83');
    screen.remove();
  });

  it('falls back to orange without a DOM canvas', () => {
    expect(accentOf({ canvas: {} })).toBe(THEME_CORAL);
    expect(accentOf(undefined)).toBe(THEME_CORAL);
  });
});
