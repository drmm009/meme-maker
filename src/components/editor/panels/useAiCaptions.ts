import { useEffect, useRef, useState } from 'react';
import { useMemeEditorStore, useMemeEditorStoreApi } from '../store/useMemeEditorStore';
import { generateMemeCaptions } from '../../../data/aiMemeCaptions';
import { AI_CAPTION_PREFIX, AI_NEW_CAPTION, aiCaptionAbout, aiCaptionBoxes, aiCaptionLayers, aiCaptionStyleOf, aiCaptionText, aiCaptionedTemplate } from '../aiMeme';
import type { EditorActions } from './selection';

interface Caption { id: string; text: string; fontFamily?: string; color?: string; zIndex?: number; [key: string]: unknown }
interface Template { name?: string; aiPrompt?: string; aiCategory?: string; aiIdeas?: string[]; [key: string]: unknown }
interface CaptionStore {
  captions: Caption[];
  activeTemplate: Template | null;
  updateCaptionText: (id: string, text: string | Record<string, unknown>) => void;
  setCaptions: (captions: Caption[]) => void;
  pushHistory: () => void;
  setActiveLayerId: (id: string | null) => void;
}

// The AI Meme maker's captions: the one on the meme (its words and look) and the four written with it, to
// step through. Kept by whoever stays up while its sheets come and go (AiStrip; on a desktop the
// Inspector), so the captions written last.
export function useAiCaptions(actions: EditorActions) {
  const template: Template | null = useMemeEditorStore((s: CaptionStore) => s.activeTemplate);
  const captions: Caption[] = useMemeEditorStore((s: CaptionStore) => s.captions);
  const store = useMemeEditorStoreApi() as unknown as { getState(): CaptionStore };
  const [ideas, setIdeas] = useState<string[]>(() => template?.aiIdeas ?? []);
  const [busy, setBusy] = useState(false);
  const [shuffling, setShuffling] = useState(false);
  const shuffleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (shuffleTimerRef.current) window.clearTimeout(shuffleTimerRef.current);
    };
  }, []);

  const triggerShuffleEffect = () => {
    setShuffling(true);
    if (shuffleTimerRef.current) window.clearTimeout(shuffleTimerRef.current);
    shuffleTimerRef.current = window.setTimeout(() => setShuffling(false), 450);
  };

  // The AI caption: one caption, or a two-line one's lines in the meme's two places (aiCaptionLayers).
  const aiLayers = captions.filter((c) => c.id.startsWith(AI_CAPTION_PREFIX));
  const aiCaption = aiLayers[0];
  const aiText = aiCaption ? aiCaptionText(aiLayers) : '';
  const index = aiCaption ? ideas.indexOf(aiText) : -1;

  // A caption takes the AI caption's place (keeping its look); with that caption deleted, the meme
  // starts again with this one.
  const apply = (text: string, list = ideas) => {
    const s = store.getState();
    if (aiCaption) {
      const layers = aiCaptionLayers(template, text);
      if (layers.length === aiLayers.length) {
        // The same places: just the words change.
        layers.forEach((layer, i) => s.updateCaptionText(aiLayers[i].id, layer.text));
      } else {
        // One caption becomes two (or two one): the new layers, with a new caption's look (the
        // places can differ, like Drake's white panels, so the last look may not suit them).
        const others = s.captions.filter((c) => !c.id.startsWith(AI_CAPTION_PREFIX));
        const z = aiCaption.zIndex ?? Math.max(0, ...others.map((c) => c.zIndex ?? 0)) + 1;
        s.setCaptions([...others, ...layers.map((layer, i) => ({ ...AI_NEW_CAPTION, ...layer, zIndex: z + i }))]);
      }
      s.pushHistory();
    } else if (template) {
      actions.handleChangeMeme(aiCaptionedTemplate(template, text, { prompt: template.aiPrompt || '', category: template.aiCategory || 'all', ideas: list }));
    }
  };
  const restyle = (props: Record<string, unknown>) => {
    if (!aiCaption) return;
    const s = store.getState();
    aiLayers.forEach((layer) => s.updateCaptionText(layer.id, props));
    s.pushHistory();
  };

  // The next caption; past the last (or from one edited by hand), four new ones.
  const next = async () => {
    if (busy) return;
    triggerShuffleEffect();
    if (index >= 0 && index < ideas.length - 1) {
      apply(ideas[index + 1]);
      return;
    }
    setBusy(true);
    const fresh: string[] = await generateMemeCaptions({
      prompt: template?.aiPrompt, templateName: template?.name, category: template?.aiCategory || 'all', count: 4, boxes: aiCaptionBoxes(template), about: aiCaptionAbout(template),
    }).catch(() => []);
    setBusy(false);
    if (fresh.length) {
      setIdeas(fresh);
      apply(fresh[0], fresh);
    }
  };

  // The caption before this one.
  const prev = () => {
    if (busy || index <= 0) return;
    apply(ideas[index - 1]);
  };

  const look = aiCaption ? aiCaptionStyleOf(aiCaption) : null;

  const kicker = busy ? 'Writing new captions…' : index >= 0 ? `Caption ${index + 1} of ${ideas.length}` : 'Your caption';
  return { text: aiText, has: Boolean(aiCaption), index, last: index < 0 || index >= ideas.length - 1, busy, shuffling, kicker, next, prev, look, restyle };
}

export type AiCaptions = ReturnType<typeof useAiCaptions>;
