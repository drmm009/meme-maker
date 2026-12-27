import { useState } from 'react';
import { useMemeEditorStore, useMemeEditorStoreApi } from '../store/useMemeEditorStore';
import type { MemeCaption } from '../../../model/memeDocument';
import { generateMemeCaptions } from '../../../data/aiMemeCaptions';
import { showNote } from '../note';
import { useEditorUiStoreApi } from '../store/useEditorUiStore';
import { AI_CAPTION_PREFIX, AI_NEW_CAPTION, aiCaptionAbout, aiCaptionBoxes, aiCaptionLayers, aiCaptionStyleOf, aiCaptionText, aiCaptionedTemplate, reworded } from '../aiMeme';
import type { EditorActions } from './selection';

// The AI Meme maker's captions: the four written for the meme, which one is on it, and its look. Kept by whoever
// stays up while its rows and sheets come and go (AiStrip; on a desktop the Inspector), so the captions stay too.
export function useAiCaptions(actions: EditorActions) {
  const template = useMemeEditorStore((s) => s.activeTemplate);
  const captions = useMemeEditorStore((s) => s.captions);
  const store = useMemeEditorStoreApi();
  const ui = useEditorUiStoreApi();
  const [ideas, setIdeas] = useState<string[]>(() => template?.aiIdeas ?? []);
  // Whether they are ready-made ones, as the AI couldn't be reached.
  const [ready, setReady] = useState(() => Boolean(template?.aiReady));
  const [busy, setBusy] = useState(false);

  // The AI caption: one caption, or a two-line one's lines in the meme's two places (aiCaptionLayers).
  const aiLayers = captions.filter((c) => c.id.startsWith(AI_CAPTION_PREFIX));
  const aiCaption = aiLayers[0];
  // -1 for a caption since edited by hand.
  const index = aiCaption ? ideas.indexOf(aiCaptionText(aiLayers)) : -1;

  // A caption takes the AI caption's place, keeping its look and fitted to its place; with that caption
  // deleted, the meme starts again with this one.
  const apply = (text: string, list = ideas) => {
    const s = store.getState();
    if (aiCaption) {
      const same = reworded(template, aiLayers, text);
      if (same) {
        same.forEach((words, i) => s.updateCaptionText(aiLayers[i].id, words));
      } else {
        // One caption becomes two (or two one): the new layers, with a new caption's look (the
        // places can differ, like Drake's white panels, so the last look may not suit them).
        const layers = aiCaptionLayers(template, text);
        const others = s.captions.filter((c) => !c.id.startsWith(AI_CAPTION_PREFIX));
        const z = aiCaption.zIndex ?? Math.max(0, ...others.map((c) => c.zIndex ?? 0)) + 1;
        s.setCaptions([...others, ...layers.map((layer, i) => ({ ...AI_NEW_CAPTION, ...layer, zIndex: z + i }) as MemeCaption)]);
      }
      s.pushHistory();
    } else if (template) {
      actions.handleChangeMeme(aiCaptionedTemplate(template, text, { prompt: template.aiPrompt || '', category: template.aiCategory || 'all', ideas: list, ready }));
    }
  };
  const restyle = (props: Record<string, unknown>) => {
    if (!aiCaption) return;
    const s = store.getState();
    aiLayers.forEach((layer) => s.updateCaptionText(layer.id, props));
    s.pushHistory();
  };

  // One of them put on the meme.
  const pick = (i: number) => {
    if (!busy && i !== index && ideas[i]) apply(ideas[i]);
  };

  // Four new ones, the first put on the meme.
  const more = async () => {
    if (busy) return;
    setBusy(true);
    const { captions: fresh, written } = await generateMemeCaptions({
      prompt: template?.aiPrompt, templateName: template?.name, category: template?.aiCategory || 'all', count: 4, boxes: aiCaptionBoxes(template), about: aiCaptionAbout(template),
    }).catch(() => ({ captions: [], written: false }));
    setBusy(false);
    // Those the AI wrote aren't given up for ready-made ones.
    if (!written && ideas.length && !ready) {
      showNote(ui, 'The AI can’t be reached just now. Try again in a moment.', true);
      return;
    }
    if (fresh.length) {
      setReady(!written);
      setIdeas(fresh);
      apply(fresh[0], fresh);
    }
  };

  const look = aiCaption ? aiCaptionStyleOf(aiCaption) : null;

  return { ideas, index, ready, has: Boolean(aiCaption), busy, pick, more, look, restyle };
}

export type AiCaptions = ReturnType<typeof useAiCaptions>;
