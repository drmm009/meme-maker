// @vitest-environment node
// The AI's notes on templates and the places the app puts their lines must agree box for box.
import { describe, expect, it } from 'vitest';
import { templateNote } from './templates';
import { aiCaptionBoxes } from '../../../src/components/editor/aiMeme';
import { ANIMAL_TEMPLATES } from '../../../src/data/animalTemplates';

// Each meme the app places by hand (aiMeme.ts PANELS), by its Imgflip name and picture.
const PLACED: [string, string][] = [
  ['Drake Hotline Bling', '30b1gx.jpg'],
  ['Drake Blank', '1iruch.jpg'],
  ['Two Buttons', '1g8my4.jpg'],
  ['Distracted Boyfriend', '1ur9b0.jpg'],
  ['Expanding Brain', '1jwhww.jpg'],
  ["Gru's Plan", '26jxvz.jpg'],
  ['Left Exit 12 Off Ramp', '22bdq6.jpg'],
  ['Epic Handshake', '28j0te.jpg'],
  ['Is This A Pigeon', '1o00in.jpg'],
  ['Mother Ignoring Kid Drowning In A Pool', '46hhvr.jpg'],
  ['Buff Doge vs. Cheems', '43a45p.png'],
  ['Running Away Balloon', '261o3j.jpg'],
  ['Trade Offer', '54hjww.jpg'],
  ['Anakin Padme 4 Panel', '5c7lwq.png'],
  ['Woman Yelling At Cat', '345v97.jpg'],
  ['Bell Curve', '8tw3vb.png'],
  ['Panik Kalm Panik', '3qqcim.png'],
];

describe('template notes', () => {
  it.each(PLACED)('%s: the AI is told one role per place the app has', (name, picture) => {
    const places = aiCaptionBoxes({ imageUrl: `https://i.imgflip.com/${picture}` }).length;
    expect(places).toBeGreaterThanOrEqual(2);
    expect(templateNote(name)?.boxes).toHaveLength(places);
  });

  it.each(ANIMAL_TEMPLATES.map((t) => [t.name, t] as const))('%s: the AI knows the joke and each caption\'s part', (name, t) => {
    expect(templateNote(name)?.boxes).toHaveLength(aiCaptionBoxes(t).length);
  });
});
