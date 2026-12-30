import { useEffect, useRef, useState, forwardRef, useImperativeHandle, useMemo, type ReactNode } from 'react';
import type Konva from 'konva';
import { Stage, Layer, Rect, Group, Shape, Image as KonvaImage } from 'react-konva';
import { useEditorStore } from '../../store/useVideoEditorStore';
import { useShallow } from 'zustand/react/shallow';
import { drawOrder } from '../../utils/layerOrder';
import { MAX_TIMELINE_MS } from '../../utils/clipGroup';
import { watermarkClip, watermarkLogoClip } from '../../utils/brandCard';
import CanvasMedia from './preview/CanvasMedia';
import CanvasText, { type ClipTap } from './preview/CanvasText';
import GridOverlay from './preview/GridOverlay';
import { BANDS, bandRects, bandsOn, withBands } from '../../utils/videoBands';
import { frameFit, frameHole, paintVideoFrame } from '../../utils/videoFrame';
import CanvasFlash from './preview/CanvasFlash';
import { STAGE_WIDTH, type Clip, type StickerClip } from '../../model/videoProject';
import { useStageFit } from './preview/useStageFit';
import { openVideoWriter } from './videoWriter';

// Initial stage size before useStageFit measures the space (it then sizes the stage directly).
const INITIAL_SIZE = { width: 800, height: 450 };

// The video editor's Konva preview: every clip on one layer, bottom to top in the same order as
// the export, in 800-wide stage units scaled to fit its container. Clips keep themselves in step
// with the playhead (see preview/).
// The watermark's logo, as the export draws it (a sticker clip from watermarkLogoClip).
function WatermarkLogo({ clip }: { clip: StickerClip }) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    const img = new window.Image();
    let live = true;
    img.onload = () => { if (live) setImage(img); };
    img.src = clip.url;
    return () => { live = false; };
  }, [clip.url]);
  if (!image) return null;
  return <KonvaImage image={image} x={clip.x} y={clip.y} width={clip.width} height={clip.height} opacity={clip.opacity} />;
}

export interface CanvasPreviewHandle { getStream: () => MediaStream | null }

const CanvasPreview = forwardRef<CanvasPreviewHandle, { children?: ReactNode }>((props, ref) => {
  const { items, activeItemId, setActiveItem, updateItem, canvasAspectRatio, backgroundColor, layoutId, watermark, videoHeader, videoFooter, videoFrame } = useEditorStore(
    useShallow(state => ({
      items: state.items,
      activeItemId: state.activeItemId,
      setActiveItem: state.setActiveItem,
      updateItem: state.updateItem,
      canvasAspectRatio: state.canvasAspectRatio,
      backgroundColor: state.backgroundColor,
      layoutId: state.layoutId,
      watermark: state.watermark,
      videoHeader: state.videoHeader,
      videoFooter: state.videoFooter,
      videoFrame: state.videoFrame
    }))
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const stageHeight = STAGE_WIDTH / canvasAspectRatio;
  const logicalDimensions = useMemo(() => ({ width: STAGE_WIDTH, height: STAGE_WIDTH / canvasAspectRatio }), [canvasAspectRatio]);
  // The watermark sits over everything for the whole video; it can't be picked or dragged.
  const watermarkItem = useMemo(() => watermarkClip(watermark, MAX_TIMELINE_MS, canvasAspectRatio), [watermark, canvasAspectRatio]);
  const watermarkLogo = useMemo(() => watermarkLogoClip(watermark, MAX_TIMELINE_MS, canvasAspectRatio), [watermark, canvasAspectRatio]);

  useStageFit(containerRef, stageRef, canvasAspectRatio);

  useImperativeHandle(ref, () => ({
    getStream: () => {
      const canvas = stageRef.current?.getContent().querySelector('canvas');
      return canvas ? canvas.captureStream(60) : null;
    }
  }));

  const select = (id: string) => (e: ClipTap) => {
    e.cancelBubble = true;
    setActiveItem(id);
  };

  // One entry of the draw order as its Konva node: the bars' layer (the header and footer bars and a
  // meme style's frame), a text, or a photo, video or sticker.
  const renderClip = (item: Clip | typeof BANDS) => (item === BANDS ? (
    <Group key="video-bands" listening={false}>
      {bandRects(videoHeader, videoFooter, STAGE_WIDTH, stageHeight).map((r, i) => <Rect key={i} {...r} listening={false} />)}
      {videoFrame && (
        <Shape
          listening={false}
          sceneFunc={(ctx) => {
            const hole = frameHole(videoFrame, videoHeader, videoFooter, STAGE_WIDTH, stageHeight);
            if (hole) paintVideoFrame(ctx._context, videoFrame, hole, STAGE_WIDTH, stageHeight);
          }}
        />
      )}
    </Group>
  ) : item.type === 'text' ? (
    <CanvasText
      key={item.id}
      item={item}
      isSelected={activeItemId === item.id}
      onSelect={select(item.id)}
      onEditStart={(clip) => openVideoWriter(clip.id)}
      onChange={(newAttrs) => updateItem(item.id, newAttrs)}
      canvasDimensions={logicalDimensions}
    />
  ) : item.type === 'audio' ? null : (
    // Photo, video or sticker (sounds aren't in the draw order)
    <CanvasMedia
      key={item.id}
      item={item}
      canvasDimensions={logicalDimensions}
      isSelected={activeItemId === item.id}
      onSelect={select(item.id)}
      onChange={(newAttrs) => updateItem(item.id, newAttrs)}
    />
  ));

  return (
    <div
      className="canvas-container"
      ref={containerRef}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) setActiveItem(null);
      }}
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        /* Transparent so the parent glass card shows — no black letterbox */
        backgroundColor: 'transparent',
        overflow: 'hidden',
        position: 'relative'
      }}
    >
      {/* Stage wrapper: shrink-wraps exactly to stage pixel size so no black gaps */}
      <div id="stage-sink-wrapper" style={{ position: 'relative', width: INITIAL_SIZE.width, height: INITIAL_SIZE.height, flexShrink: 0, borderRadius: '12px', overflow: 'hidden', boxShadow: 'var(--shadow-md)' }}>
        {/* MOBILE HACK: Render native videos behind the canvas so the browser compositor doesn't suspend them! */}
        <div id="video-sink" style={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none' }}></div>

        <Stage
          ref={stageRef}
          width={INITIAL_SIZE.width}
          height={INITIAL_SIZE.height}
          scaleX={INITIAL_SIZE.width / STAGE_WIDTH}
          scaleY={INITIAL_SIZE.height / stageHeight}
          onClick={() => setActiveItem(null)}
          onTap={() => setActiveItem(null)}
          style={{ touchAction: 'none', zIndex: 1 }}
        >
          <Layer id="media-layer">
            {/* Solid background so video export isn't transparent/black */}
            <Rect x={0} y={0} width={STAGE_WIDTH} height={stageHeight} fill={backgroundColor || '#ffffff'} listening={false} />

            {/* All clips stay mounted; each shows itself only during its time on the timeline. The
                header and footer bars sit over the clips and photos, under stickers and text; with
                a meme style's frame, the clips and photos under them fit inside it. */}
            {(() => {
              const ordered = withBands(drawOrder(items), bandsOn(videoHeader, videoFooter, videoFrame));
              const fit = frameFit(videoFrame, videoHeader, videoFooter, STAGE_WIDTH, stageHeight);
              const cut = fit ? ordered.indexOf(BANDS) : -1;
              if (!fit || cut <= 0) return ordered.map(renderClip);
              return [
                <Group key="framed-clips" x={fit.x} y={fit.y} scaleX={fit.scale} scaleY={fit.scale}>
                  {ordered.slice(0, cut).map(renderClip)}
                </Group>,
                ...ordered.slice(cut).map(renderClip),
              ];
            })()}
            {layoutId && <GridOverlay layoutId={layoutId} width={STAGE_WIDTH} height={stageHeight} />}
            {(watermarkItem || watermarkLogo) && (
              <Group listening={false}>
                {watermarkItem && <CanvasText item={watermarkItem} isSelected={false} onSelect={() => {}} onEditStart={() => {}} onChange={() => {}} />}
                {watermarkLogo && <WatermarkLogo clip={watermarkLogo} />}
              </Group>
            )}
          </Layer>
        </Stage>
        <CanvasFlash />

        {/* Overlays laid on the canvas (the empty video's start prompt). */}
        {props.children}
      </div>
    </div>
  );
});

export default CanvasPreview;
