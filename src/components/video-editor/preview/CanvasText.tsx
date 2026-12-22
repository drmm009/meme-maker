import React, { useEffect, useReducer, useRef, useState } from 'react';
import Konva from 'konva';
import { Image as KonvaImage, Transformer, Group, Line } from 'react-konva';
import { onTextFontsLoaded, textBitmap, textImageAttrs, type TextBitmap } from '../../../utils/textBitmap';
import { useEditorStore } from '../../../store/useVideoEditorStore';
import { clipOpacity, type TextClip } from '../../../model/videoProject';
import { useTextPlayback } from './useTextPlayback';
import { SELECTION_PROPS, TEXT_ANCHORS, decorateSelection } from './selectionStyle';
import { useTextGestures } from './useTextGestures';
import type { Size } from './textGestures';

// A tap or click on a clip on the preview.
export type ClipTap = Konva.KonvaEventObject<MouseEvent | TouchEvent>;

interface CanvasTextProps {
  item: TextClip;
  isSelected: boolean;
  onSelect: (e: ClipTap) => void;
  onChange: (next: Partial<TextClip>) => void;
  onEditStart?: (item: TextClip) => void;
  canvasDimensions?: Size;
}

// Picture pixels per stage unit for the preview: the stage's scale on this screen, in quarter steps
// (so resizing the window doesn't redraw every text for each pixel).
const previewScale = (stage: Konva.Stage) => {
  const s = (stage?.scaleX() || 0.5) * (Konva.pixelRatio || 1);
  return Math.min(3, Math.max(0.5, Math.ceil(s * 4) / 4));
};

// A text clip on the preview: the image editor's caption painter draws it into a picture
// (utils/textBitmap), shown here as one image. A tap selects it; a tap on it already selected opens
// the writing mode (onEditStart, VideoTextWriter), as a caption's in the image editor. Its handles,
// pinch and drag work as the image editor's captions (useTextGestures).
const CanvasText = ({ item, isSelected, onSelect, onChange, onEditStart, canvasDimensions }: CanvasTextProps) => {
  const nodeRef = useRef<Konva.Image>(null);
  const groupRef = useRef<Konva.Group>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const itemRef = useRef(item);
  const [scale, setScale] = useState(1);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const bitmapRef = useRef<TextBitmap | null>(null);
  const { liveRef, guides, handlers, boundBoxFunc, anchorDragBoundFunc } = useTextGestures({ item, isSelected, nodeRef, trRef, bitmapRef, scale, canvas: canvasDimensions, onChange });
  // Mid-gesture the node already shows the live look; a render then keeps it.
  const shown = liveRef.current ? { ...item, ...liveRef.current } : item;
  const bitmap = textBitmap(shown, scale);
  const attrs = textImageAttrs(shown, bitmap);

  useEffect(() => {
    itemRef.current = item;
  }, [item]);

  // The selection frame and handles go round the text's box, not the room the picture keeps for
  // the outline, shadow and effects.
  bitmapRef.current = bitmap;
  useEffect(() => {
    const node = nodeRef.current;
    if (!node) return;
    node.getSelfRect = () => {
      const b = bitmapRef.current as TextBitmap;
      return { x: b.boxX, y: b.boxY, width: b.boxWidth, height: b.boxHeight };
    };
  }, []);

  // The stage's scale is known once mounted, and changes as the preview resizes.
  useEffect(() => {
    const stage = groupRef.current?.getStage();
    if (!stage) return undefined;
    const update = () => setScale(previewScale(stage));
    update();
    stage.on('scaleXChange.text', update);
    return () => { stage.off('scaleXChange.text', update); };
  }, []);

  // A web font that arrives after the first drawing: draw again with it.
  useEffect(() => onTextFontsLoaded(redraw), []);

  useTextPlayback(item, { itemRef, groupRef, nodeRef, trRef, scale });

  useEffect(() => {
    if (isSelected && trRef.current && nodeRef.current) {
      trRef.current.nodes([nodeRef.current]);
      decorateSelection(trRef.current, {
        onDuplicate: () => useEditorStore.getState().duplicateItem(item.id),
        onDelete: () => useEditorStore.getState().removeItem(item.id),
      });
      trRef.current.getLayer()?.batchDraw();
    }
  }, [isSelected, item.id]);

  // The selected text's handles above every other clip (text and stickers drawn after it included),
  // so a handle is never under another clip.
  useEffect(() => {
    if (isSelected) trRef.current?.moveToTop();
  });
  useEffect(() => {
    trRef.current?.forceUpdate();
  });

  const tap = (e: ClipTap) => {
    const again = isSelected;
    onSelect(e);
    if (again && onEditStart) onEditStart(item);
  };
  // Taps land on the text's box only, not the room its picture keeps around it for the outline and
  // shadow (which would cover the clips beside it, and their handles).
  const hitBox = (ctx: Konva.Context, shape: Konva.Shape) => {
    ctx.beginPath();
    ctx.rect(bitmap.boxX, bitmap.boxY, bitmap.boxWidth, bitmap.boxHeight);
    ctx.closePath();
    ctx.fillStrokeShape(shape);
  };
  return (
    <React.Fragment>
      {/* The clip's opacity sits outside the group its animation fades, so the two multiply. */}
      <Group opacity={clipOpacity(item)}>
        <Group ref={groupRef}>
          <KonvaImage
            id={`text-${item.id}`}
            ref={nodeRef}
            {...attrs}
            draggable
            onClick={tap}
            onTap={tap}
            hitFunc={hitBox}
            onDragMove={handlers.onDragMove}
            onDragEnd={handlers.onDragEnd}
            onTransform={handlers.onTransform}
            onTransformEnd={handlers.onTransformEnd}
          />
        </Group>
      </Group>
      {/* Centre guides while a drag has snapped the text onto a centre line. */}
      {guides && canvasDimensions && (
        <Group listening={false}>
          {guides.vertical !== null && <Line points={[guides.vertical, 0, guides.vertical, canvasDimensions.height]} stroke="#ff5a36" strokeWidth={1.5} strokeScaleEnabled={false} dash={[6, 4]} />}
          {guides.horizontal !== null && <Line points={[0, guides.horizontal, canvasDimensions.width, guides.horizontal]} stroke="#ff5a36" strokeWidth={1.5} strokeScaleEnabled={false} dash={[6, 4]} />}
        </Group>
      )}
      {isSelected && (
        <Transformer
          ref={trRef}
          {...SELECTION_PROPS}
          // The frame fits the text's box, as the image editor's caption frame does.
          padding={0}
          keepRatio={true}
          enabledAnchors={TEXT_ANCHORS}
          flipEnabled={false}
          boundBoxFunc={boundBoxFunc}
          anchorDragBoundFunc={anchorDragBoundFunc}
        />
      )}
    </React.Fragment>
  );
};

export default CanvasText;
