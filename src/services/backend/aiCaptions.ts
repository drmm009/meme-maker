// AI meme captions from MemeLime's AI Worker (cloudflare/ai-worker: an open model on Cloudflare
// Workers AI at VITE_AI_URL, https://api.memelime.com). The idea, the template's name and the vibe
// go to it; nothing about the person or their pictures does. Any trouble (no address set, offline,
// slow, rate limited, the free daily allowance used up) resolves to an empty list, and the caller
// falls back to the built-in caption library.
const env = import.meta.env as Record<string, string | undefined>;
export const AI_URL = (env.VITE_AI_URL || '').replace(/\/+$/, '');
export const aiCaptionsOn = (): boolean => Boolean(AI_URL);

const TIMEOUT_MS = 12000;

export interface CaptionAsk {
  prompt?: string;
  templateName?: string;
  category?: string;
  count?: number;
  // The meme's text boxes (aiCaptionBoxes in editor/aiMeme.ts): one line of each caption per box.
  boxes?: string[];
  // What the meme's joke is, if its template says (aiCaptionAbout): `boxes` is then what each is for.
  about?: string;
}

export async function fetchAiCaptions(ask: CaptionAsk): Promise<string[]> {
  if (!aiCaptionsOn()) return [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${AI_URL}/ai/captions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: ask.prompt || '',
        templateName: ask.templateName || '',
        category: ask.category || 'all',
        count: ask.count || 4,
        ...(ask.boxes?.length && { boxes: ask.boxes }),
        ...(ask.about && { about: ask.about }),
      }),
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const body = (await res.json()) as { captions?: unknown };
    return Array.isArray(body.captions) ? body.captions.filter((c): c is string => typeof c === 'string' && c.trim().length > 0) : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
