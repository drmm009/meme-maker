import { useRef } from 'react';
import { useMemeEditorStore, useMemeEditorStoreApi } from '../store/useMemeEditorStore';
import { newLayerPosition } from './newLayerPosition';
import { useEditorUiStore, useEditorUiStoreApi } from '../store/useEditorUiStore';
import { STICKER_BUBBLE_SIZE } from '../stickerMaker';
import { bubbleLook } from '../panels/bubblePresets';
import type { MemeCaption } from '../../../model/memeDocument';

// What a bubble changes of a text.
const LOOK = ['bgColor', 'color', 'stroke', 'strokeWidth', 'fontFamily', 'width', 'hasCustomWidth', 'bgStyle', 'gradient', 'effect', 'curve'] as const satisfies readonly (keyof MemeCaption)[];

export function useBubbleActions({ activeCaption, updateActiveCaptionProps }: {
  activeCaption: MemeCaption | null | undefined;
  updateActiveCaptionProps: (props: Partial<MemeCaption>) => void;
}) {
  const captions = useMemeEditorStore((s) => s.captions);
  const stickers = useMemeEditorStore((s) => s.stickers);
  const imageLayers = useMemeEditorStore((s) => s.imageLayers);
  const setShowBubbleLayouts = useEditorUiStore((s) => s.setShowBubbleLayouts);
  const docApi = useMemeEditorStoreApi();
  const uiApi = useEditorUiStoreApi();
  const setCaptions = useMemeEditorStore((s) => s.setCaptions);
  const setActiveLayerId = useMemeEditorStore((s) => s.setActiveLayerId);
  const setActiveTab = useEditorUiStore((s) => s.setActiveTab);
  const openSheet = useEditorUiStore((s) => s.openSheet);
  const pushHistory = useMemeEditorStore((s) => s.pushHistory);

  // How each text looked before it was made a bubble, for Remove to give back.
  const before = useRef(new Map<string, Partial<MemeCaption>>());

  // A style's look (bubblePresets' bubbleLook, shared with the video editor).
  const getPresetProps = bubbleLook;

  // Chat & Speech Bubble Generator: a style's id, or the style and words.
  const handleAddBubble = (data: string | { style?: string; text?: string } = {}) => {
    const style = typeof data === 'string' ? data : (data.style || 'imessage-send');
    const text = (typeof data === 'object' && data.text) ? data.text : (
      style.startsWith('imessage') || style.startsWith('whatsapp')
        ? 'are you free to hop on a quick 5-min call?'
        : (style === 'shout' || style === 'action-red')
          ? 'OMG NOOO!'
          : (style === 'action-neon')
            ? 'SYSTEM OVERRIDE'
            : (style === 'thought')
              ? 'Thinking...'
              : 'Wait a minute...'
    );

    const maxZ = Math.max(-1, ...captions.map(c => c.zIndex ?? -1), ...stickers.map(s => s.zIndex ?? -1), ...(imageLayers || []).map(i => i.zIndex ?? -1));
    const { bgColor, textColor, fontFamily, stroke, strokeWidth, width } = getPresetProps(style);

    if (activeCaption && activeCaption.bubbleStyle) {
      updateActiveCaptionProps({
        bubbleStyle: style,
        text: text,
        bgColor: bgColor,
        color: textColor,
        stroke: stroke,
        strokeWidth: strokeWidth,
        fontFamily: fontFamily,
        width: width,
      });
      setShowBubbleLayouts(true);
      return;
    }

    const pos = newLayerPosition('phrase', docApi.getState());

    const newCap: MemeCaption = {
      id: `bubble-${Date.now()}`,
      text: text,
      bubbleStyle: style,
      bgColor: bgColor,
      color: textColor,
      stroke: stroke,
      strokeWidth: strokeWidth,
      align: 'center',
      x: pos.x,
      y: pos.y,
      fontSize: uiApi.getState().mode === 'sticker' ? STICKER_BUBBLE_SIZE : 42,
      fontFamily: fontFamily,
      width: width,
      zIndex: maxZ + 1,
    };

    const nextCaps = [...captions, newCap];
    setCaptions(nextCaps);
    setActiveLayerId(newCap.id);
    setActiveTab('text');
    setShowBubbleLayouts(true);
    openSheet('bubble');
    pushHistory();
  };

  const handleApplyBubbleStyle = (styleId: string) => {
    if (!activeCaption) {
      handleAddBubble(styleId);
      return;
    }
    const { bgColor, textColor, fontFamily, stroke, strokeWidth, width } = getPresetProps(styleId);
    // Plain text becoming a bubble takes the bubble's width and drops looks a bubble doesn't draw.
    const fromText = !activeCaption.bubbleStyle;
    if (fromText) before.current.set(activeCaption.id, Object.fromEntries(LOOK.map((k) => [k, activeCaption[k]])));

    updateActiveCaptionProps({
      bubbleStyle: styleId,
      bgColor: bgColor,
      color: textColor,
      fontFamily: fontFamily,
      stroke: stroke,
      strokeWidth: strokeWidth,
      width: fromText ? width : activeCaption.width || width,
      ...(fromText ? { bgStyle: undefined, gradient: null, effect: undefined, curve: 0, hasCustomWidth: false } : {}),
    });
  };

  // Remove on the bubble sheet: a bubble added as one (its id `bubble-…`) goes; text made into a
  // bubble goes back to how it looked (plain meme text, if that was in an earlier visit), its words kept.
  // Returns whether the layer is to be deleted.
  const handleRemoveBubble = () => {
    if (!activeCaption || String(activeCaption.id).startsWith('bubble-')) return true;
    updateActiveCaptionProps({
      bubbleStyle: undefined,
      bgColor: undefined,
      color: '#ffffff',
      stroke: '#000000',
      strokeWidth: undefined,
      fontFamily: 'Impact, sans-serif',
      ...before.current.get(activeCaption.id),
    });
    return false;
  };

  return { handleAddBubble, handleApplyBubbleStyle, handleRemoveBubble };
}
