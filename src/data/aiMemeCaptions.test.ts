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
    const captions = await generateMemeCaptions({ prompt: 'mondays', templateName: 'Drake', category: 'work', count: 4 });
    expect(captions).toEqual(['One', 'Two', 'Three', 'Four']);
    expect(ai.fetchAiCaptions).toHaveBeenCalledWith({ prompt: 'mondays', templateName: 'Drake', category: 'work', count: 4, boxes: [], about: '' });
  });

  it('falls back to the built-in library when the AI gives nothing, and tops up when it gives too few', async () => {
    const captions = await generateMemeCaptions({ prompt: 'mondays', templateName: 'Drake', count: 4 });
    expect(captions).toHaveLength(4);
    expect(new Set(captions).size).toBe(4);
    ai.fetchAiCaptions.mockResolvedValue(['Only one from AI']);
    const mixed = await generateMemeCaptions({ category: 'students', count: 3 });
    expect(mixed[0]).toBe('Only one from AI');
    expect(mixed).toHaveLength(3);
  });
});

describe('libraryCaptions', () => {
  it('keeps to the vibe asked for', () => {
    const all = libraryCaptions({ category: 'students', count: 100 });
    expect(all.length).toBeGreaterThan(0);
    expect(all.some((c) => /exam|assignment|Professor/i.test(c))).toBe(true);
  });
});
