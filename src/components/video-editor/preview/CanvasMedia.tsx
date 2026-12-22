import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type Konva from 'konva';
import { Image as KonvaImage, Transformer } from 'react-konva';
import { useEditorStore, type ClipPatch } from '../../../store/useVideoEditorStore';
import type { ClipFields, ImageClip, StickerClip, VideoClip } from '../../../model/videoProject';
import { applyMotion, applyPunch } from './nodeMotion';
import { clipCrop } from '../../../utils/clipCrop';
import { dropSlotIndex, fitPlacement, isOnScreen, mediaAttrs } from './previewMath';
import { nodeCentre, setDragPoint } from './panelDrag';
import { pictureArea } from '../../../utils/videoPanels';
import { attachPreviewVideo } from './previewVideo';
import { useFrameEffects } from './useFrameEffects';
import { drawGifFrame, useGifFrames, type GifCanvas } from './useGifFrames';
import { hasStickerLook, stickerLookImage } from '../../../utils/stickerLook';
import { blurSubjectUrl, hasPhotoPicture, photoNodeAttrs, photoPicture } from '../../../utils/photoLook';
import { SELECTION_PROPS, STICKER_ANCHORS, decorateSelection } from './selectionStyle';
import type { ClipTap } from './CanvasText';
import type { Size } from './textGestures';

type MediaClip = VideoClip | ImageClip | StickerClip;
type Picture = HTMLImageElement | HTMLCanvasElement | HTMLVideoElement;

interface CanvasMediaProps {
  item: MediaClip;
  isSelected: boolean;
  onSelect: (e: ClipTap) => void;
  onChange: (next: ClipPatch) => void;
  canvasDimensions?: Size;
}

// A photo, sticker (animated GIFs included) or video on the preview: draggable and resizable when
// selected, shown only during its time on the timeline. Videos play from a hidden <video>
// (previewVideo.ts); green screen and filters go through useFrameEffects.
const CanvasMedia = ({ item, isSelected, onSelect, onChange, canvasDimensions }: CanvasMediaProps) => {
  const [image, setImage] = useState<Picture | null>(null);
  const imageRef = useRef<Konva.Image>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const itemRef = useRef(item);
  const gifRef = useRef<GifCanvas | null>(null);
  // The look fields of whichever kind of clip this is.
  const look: ClipFields = item;

  const { effectImage, drawEffects } = useFrameEffects(item, image, imageRef);

  useEffect(() => {
    itemRef.current = item;
  }, [item]);

  // New media is placed once its size is known (through a ref: it closes over item and onChange).
  const positionMediaRef = useRef<((naturalWidth: number, naturalHeight: number) => void) | null>(null);
  positionMediaRef.current = (naturalWidth, naturalHeight) => {
    const { layoutSlots, videoHeader, videoFooter } = useEditorStore.getState();
    const area = canvasDimensions ? pictureArea(videoHeader, videoFooter, canvasDimensions.width, canvasDimensions.height) : null;
    const patch = fitPlacement(item, naturalWidth, naturalHeight, canvasDimensions, layoutSlots || [], area);
    if (patch) onChange({ ...item, ...patch });
  };

  useEffect(() => {
    if ((item.type === 'image' || item.type === 'sticker') && item.url) {
      const img = new window.Image();
      img.src = item.url;
      img.onload = () => {
        // An animated GIF may already be showing its decoded frames; keep that canvas.
        setImage(gifRef.current?.canvas || img);
        positionMediaRef.current?.(img.width, img.height);
      };
      return undefined;
    }
    if (item.type === 'video' && item.url) {
      // itemRef is already this render's item; the video follows later changes through it.
      return attachPreviewVideo({
        item: itemRef.current as VideoClip, itemRef: itemRef as React.RefObject<VideoClip>, imageRef, trRef, setImage, drawEffects,
        onMetadata: (w, h) => positionMediaRef.current?.(w, h),
      });
    }
    return undefined;
  }, [item.url, item.type, item.id, canvasDimensions, drawEffects]);

  useGifFrames(item, itemRef, gifRef, setImage);

  // A sticker's die-cut border and shadow, drawn by the image editor's painting into a picture of
  // the same shape (redrawn when the look or its size on the stage changes).
  // A photo's or sticker's picture (a video's frames are never redrawn this way).
  const still = image instanceof HTMLVideoElement ? null : image;
  const looked = hasStickerLook(item);
  const shownWidth = Math.round((item.width || 0) * (item.scaleX || 1));
  const lookImage = useMemo(
    () => (looked && still && !gifRef.current ? stickerLookImage(still, item) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [looked, image, look.dieCut, look.dieCutColor, look.dieCutWidth, look.shadowSize, look.shadowColor, shownWidth],
  );

  // A photo's filter and background blur, drawn by the image editor's painting into a picture of the
  // same shape (its frame is drawn by the node: photoNodeAttrs). The blur keeps the subject sharp.
  const subjectUrl = blurSubjectUrl(item);
  const [subject, setSubject] = useState<{ url: string; img: HTMLImageElement } | null>(null);
  useEffect(() => {
    if (!subjectUrl) return undefined;
    let alive = true;
    const img = new window.Image();
    img.onload = () => alive && setSubject({ url: subjectUrl, img });
    img.src = subjectUrl;
    return () => { alive = false; };
  }, [subjectUrl]);
  const shownSubject = subject?.url === subjectUrl ? subject.img : null;
  const pictured = hasPhotoPicture(item);
  const photoImage = useMemo(
    () => (pictured && still && !gifRef.current ? photoPicture(still, item, shownSubject) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pictured, image, shownSubject, JSON.stringify(look.filters || null), look.bgBlur],
  );

  // Photos and stickers: show and hide with the playhead, step GIF frames, and move freeze frames
  // through their transitions. (Videos do this in previewVideo.)
  useEffect(() => {
    if (item.type === 'video') return undefined;
    return useEditorStore.subscribe((state) => {
      const latest = state.items.find((i): i is MediaClip => i.id === itemRef.current.id && i.type !== 'text' && i.type !== 'audio') || itemRef.current;
      const visible = isOnScreen(latest, state.playhead);
      const node = imageRef.current;
      if (node && node.visible() !== visible) {
        node.visible(visible);
        if (trRef.current) trRef.current.visible(visible);
        node.getLayer()?.batchDraw();
      }
      if (node && visible && drawGifFrame(gifRef.current, state.playhead, latest)) node.getLayer()?.batchDraw();
      if (node && latest.type === 'image' && (latest.isFreeze || latest.motion) && applyMotion(node, latest, state)) node.getLayer()?.batchDraw();
    });
  }, [item.type, item.startMs, item.endMs]);

  // The crop, in the pixels of whatever is showing (it changes size when a filter or green screen
  // turns on), and again when photo motion goes off. Videos and freeze frames keep it up to date as they play (applyMotion).
  const crop = clipCrop(item);
  useLayoutEffect(() => {
    const node = imageRef.current;
    if (node && applyPunch(node, 1, crop)) node.getLayer()?.batchDraw();
  }, [crop.x, crop.y, crop.width, crop.height, image, effectImage, lookImage, photoImage, look.motion]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (isSelected && trRef.current && imageRef.current) {
      trRef.current.nodes([imageRef.current]);
      decorateSelection(trRef.current, {
        onDuplicate: () => useEditorStore.getState().duplicateItem(item.id),
        onDelete: () => useEditorStore.getState().removeItem(item.id),
      });
      trRef.current.getLayer()?.batchDraw();
    }
  }, [isSelected, item.id]);

  // The selected clip's handles above every other clip (text and stickers drawn after it included),
  // so a handle is never under another clip.
  useEffect(() => {
    if (isSelected) trRef.current?.moveToTop();
  });

  return (
    <React.Fragment>
      <KonvaImage
        ref={imageRef}
        image={lookImage || photoImage || effectImage || image || undefined}
        {...mediaAttrs(item)}
        {...photoNodeAttrs(item)}
        draggable
        onClick={onSelect}
        onTap={onSelect}
        onDragMove={(e) => setDragPoint(nodeCentre(e.target))}
        onDragEnd={(e) => {
          setDragPoint(null);
          const x = e.target.x();
          const y = e.target.y();
          // The layout panel it was dropped on (used for z-order and background colour targets).
          onChange({ ...item, slotIndex: dropSlotIndex(item, x, y, useEditorStore.getState().layoutSlots || []), x, y });
        }}
        onTransformEnd={() => {
          const node = imageRef.current;
          if (!node) return;
          // A flipped clip's node has a negative scale; the flip itself is kept in flipX/flipY.
          onChange({ ...item, x: node.x(), y: node.y(), scaleX: Math.abs(node.scaleX()), scaleY: Math.abs(node.scaleY()), rotation: node.rotation() });
        }}
      />
      {isSelected && (
        <Transformer
          ref={trRef}
          {...SELECTION_PROPS}
          // A sticker's side bars left and right only, as the image editor's.
          {...(item.type === 'sticker' ? { enabledAnchors: STICKER_ANCHORS } : {})}
          // Limit minimum size
          boundBoxFunc={(oldBox, newBox) => (newBox.width < 10 || newBox.height < 10 ? oldBox : newBox)}
        />
      )}
    </React.Fragment>
  );
};

export default CanvasMedia;
