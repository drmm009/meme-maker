import type { ChangeEvent } from 'react';
import { useMemeEditorStore, useMemeEditorStoreApi } from '../store/useMemeEditorStore';
import { isSocialCardCaption } from '../memeEditorUtils';
import { readCardImage } from '../readImageFile';
import type { CardImage, MemeCaption, WhatsAppMessage } from '../../../model/memeDocument';

export type Caption = MemeCaption & Record<string, any>;
export type Platform = 'tweet' | 'instagram' | 'whatsapp';

export const platformOf = (c: Caption): Platform => (c.isTweetCard ? 'tweet' : c.isInstagramCard ? 'instagram' : 'whatsapp');

// The social card the Social Card maker edits: the selected one, or else the first on the meme.
export function useCard(): Caption | null {
  const captions: Caption[] = useMemeEditorStore((s: { captions: Caption[] }) => s.captions);
  const activeLayerId: string | null = useMemeEditorStore((s: { activeLayerId: string | null }) => s.activeLayerId);
  const active = captions.find((c) => c.id === activeLayerId);
  return (active && isSocialCardCaption(active) ? active : captions.find(isSocialCardCaption)) || null;
}

// A WhatsApp card's messages; a card from before multi-message chats has one, made from its text.
export const waMessagesOf = (c: Caption): WhatsAppMessage[] => (c.waMessages?.length
  ? c.waMessages
  : [{ id: 'm1', text: c.text || '', direction: c.waDirection || 'received', time: c.waTime || '11:42 PM', ticks: c.waTicks || 'blue' }]);

// The card's photo from the device, put on the card as one undo step. `toPatch` gets the picture
// and the card as it is once the picture has been read (it may have changed meanwhile).
export function usePickCardPhoto(card: Caption | null) {
  const store = useMemeEditorStoreApi() as unknown as { getState: () => { captions: Caption[]; patchLayers: (ids: string[], patch: object) => void } };
  return async (e: ChangeEvent<HTMLInputElement>, toPatch: (image: CardImage, current: Caption) => Partial<Caption>) => {
    if (!card) return;
    const image = await readCardImage(e);
    if (!image) return;
    const s = store.getState();
    const current = s.captions.find((c) => c.id === card.id);
    if (current) s.patchLayers([card.id], toPatch(image, current));
  };
}

// A change to the card recorded as an undo step straight away (a photo added or removed).
export function usePatchCardNow(card: Caption | null) {
  const patchLayers = useMemeEditorStore((s: { patchLayers: (ids: string[], patch: object) => void }) => s.patchLayers);
  return (patch: Partial<Caption>) => card && patchLayers([card.id], patch);
}
