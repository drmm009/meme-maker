import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { useMemeEditorStoreApi } from '../../editor/store/useMemeEditorStore';
import { isSocialCardCaption } from '../../editor/memeEditorUtils';
import type { MemeCaption } from '../../../model/memeDocument';
import type { CaptionPlacement } from '../layout/canvasLayout';
import type { Ref } from '../render/sceneTypes';
import { getCaptionBox, getCaptionCenterX } from './layerBoxes';
import { placeGrownText, resized, wholeCard } from './keepTextInView';

// The most of the picture's height a social card takes as it is added or written in.
const CARD_ROOM = 0.96;

/** Keeps a text on the picture as its words, font or size change, however they are changed (the writing mode, the desktop's
    fields, an AI caption): see placeGrownText. A social card is made narrower instead, as much as it takes to show whole. The
    change is part of the same undo step. Not while a handle or a pinch is resizing it, nor a bar's own text. */
export function useTextInView(options: {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  isDragging: Ref<boolean>;
  getCaptionCenterY: (cap: CaptionPlacement) => number;
  // The picture's height, and the bar's above it.
  canvasH: number;
  headerExtH: number;
}) {
  const store = useMemeEditorStoreApi();
  const latest = useRef(options);
  latest.current = options;
  useEffect(() => store.subscribe((now, before) => {
    if (now.captions === before.captions) return;
    // (Not when everything on the meme is placed anew: a change of shape, or undoing one.)
    if (now.stickers !== before.stickers && now.imageLayers !== before.imageLayers) return;
    const { canvasRef, isDragging, getCaptionCenterY, canvasH, headerExtH } = latest.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || isDragging.current) return;

    const old = new Map(before.captions.map((c) => [c.id, c]));
    const place = (cap: MemeCaption): MemeCaption => {
      const was = old.get(cap.id);
      if (isSocialCardCaption(cap)) return wholeCard(was, cap, (c) => getCaptionBox(ctx, c, canvas.width).boxHeight, canvasH * CARD_ROOM);
      if (!was || was === cap || was.x !== cap.x || was.y !== cap.y || !resized(was, cap)) return cap;
      if (cap.isBreakingNews || cap.locked) return cap;
      const inBar = cap.isHeaderCaption || cap.isFooterCaption;
      if (inBar && !cap.hasCustomPos) return cap;
      const [a, b] = [was, cap].map((c) => getCaptionBox(ctx, c, canvas.width));
      const cx = getCaptionCenterX(cap, canvas.width);
      const cy = getCaptionCenterY(cap);
      // The picture, or the bar it has been put on.
      const bottom = headerExtH + canvasH;
      const room = cy < headerExtH ? { top: 0, bottom: headerExtH } : cy > bottom ? { top: bottom, bottom: canvas.height } : { top: headerExtH, bottom };
      const to = placeGrownText({ cx, cy, w: a.textWidth, h: a.boxHeight }, b.textWidth, b.boxHeight, room, canvas.width, cap.rotation);
      if (Math.abs(to.cx - cx) < 0.5 && Math.abs(to.cy - cy) < 0.5) return cap;
      // (A bar's text dragged out of it is placed on the whole canvas, any other on the picture.)
      const y = inBar ? to.cy / canvas.height : (to.cy - headerExtH) / canvasH;
      return { ...cap, x: to.cx / canvas.width, y };
    };
    const captions = now.captions.map(place);
    if (captions.some((c, i) => c !== now.captions[i])) now.setCaptions(captions);
  }), [store]);
}
