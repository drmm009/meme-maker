// AI Meme captions: written by the AI Worker when it answers, the built-in library otherwise.
import { describe, it, expect, vi, beforeEach } from 'vitest';

const ai = vi.hoisted(() => ({ fetchAiCaptions: vi.fn(async (_options: unknown): Promise<string[]> => []) }));
vi.mock('../services/backend/aiCaptions', () => ai);

let generateMemeCaptions: typeof import('./aiMemeCaptions').generateMemeCaptions;
let libraryCaptions: typeof import('./aiMemeCaptions').libraryCaptions;

beforeEach(async () => {
  vi.resetModules();
  ai.fetchAiCaptions.mockReset().mockResolvedValue([]);
  ({ generateMemeCaptions, libraryCaptions } = await import('./aiMemeCaptions'));
});

describe('generateMemeCaptions', () => {
  it('uses the AI\'s captions, passing it the idea, template and vibe', async () => {
    ai.fetchAiCaptions.mockResolvedValue(['One', 'Two', 'Three', 'Four', 'Five']);
    const answer = await generateMemeCaptions({ prompt: 'mondays', templateName: 'Drake', category: 'work', count: 4 });
    expect(answer).toEqual({ captions: ['One', 'Two', 'Three', 'Four'], written: true });
    expect(ai.fetchAiCaptions).toHaveBeenCalledWith({ prompt: 'mondays', templateName: 'Drake', category: 'work', count: 4, boxes: [], about: '' });
  });

  it('gives ready-made ones, and says they are, when the AI gives nothing; never a mix of the two', async () => {
    const { captions, written } = await generateMemeCaptions({ prompt: 'mondays', templateName: 'Drake', count: 4 });
    expect(written).toBe(false);
    expect(captions).toHaveLength(4);
    expect(new Set(captions).size).toBe(4);
    ai.fetchAiCaptions.mockResolvedValue(['Only one from AI']);
    expect(await generateMemeCaptions({ category: 'students', count: 3 })).toEqual({ captions: ['Only one from AI'], written: true });
  });
});

describe('libraryCaptions', () => {
  it('keeps to the vibe asked for', () => {
    const all = libraryCaptions({ category: 'students', count: 100 });
    expect(all.length).toBeGreaterThan(0);
    expect(all.some((c) => /exam|assignment|Professor/i.test(c))).toBe(true);
  });

  it('has a line for each of two places on a meme of several, its vibe’s first', () => {
    const two = libraryCaptions({ category: 'students', count: 4, boxes: 3 });
    expect(two).toHaveLength(4);
    expect(two.every((c) => c.includes('\n'))).toBe(true);
    expect(two[0]).toMatch(/Professor/);
  });
});
