import { useEffect, useLayoutEffect, useRef } from 'react';
import type { FocusEvent, ReactNode } from 'react';
import { BringToFront, Copy, Eye, EyeOff, Repeat, Rewind, RotateCw, SendToBack, Snowflake, Trash2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Switch } from '../../ui';
import TextControls from '../../editor/panels/TextControls';
import type { TextCaption, TextSection } from '../../editor/panels/TextControls';
import { useEditorStore } from '../../../store/useVideoEditorStore';
import type { AudioClip, Clip, ClipType, ImageClip, StickerClip, TextClip, VideoClip } from '../../../model/videoProject';
import { previousClip } from '../../../utils/clipTransitions';
import { DEFAULT_CHROMA_KEY } from '../../../utils/chromaKey';
import { isGifSticker } from '../../../utils/stickerLook';
import { BackgroundPanel, EndCardPanel } from '../CanvasPanels';
import { GreenScreenPanel, OpacityPanel, PunchPanel } from '../ClipEffectPanels';
import { AnimationPanel, FlipPanel, MotionPanel, PlacePanel, TransitionPanel } from '../ClipLookPanels';
import CropPanel from '../CropPanel';
import FaceSwapPanel from '../FaceSwapPanel';
import { PhotoBackgroundPanel, PhotoFiltersPanel, PhotoMorePanel } from '../PhotoLookPanel';
import { photoFiltersReset } from '../photoFilters';
import { SpeedPanel, VolumePanel } from '../SpeedVolumePanels';
import { StickerDieCutAside, StickerDieCutPanel, StickerEditPanel, StickerFlipAside } from '../StickerLookPanel';
import { VideoBackgroundAside, VideoBackgroundPanel } from '../VideoBackgroundPanel';
import VideoBandsPanel from '../VideoBandsPanel';
import VideoBubblePanel from '../VideoBubblePanel';
import VideoFilterPanel from '../VideoFilterPanel';
import VideoNewsPanel from '../VideoNewsPanel';
import WatermarkPanel, { WatermarkAside } from '../WatermarkPanel';
import { cropReset, punchesClear, videoFiltersReset } from '../clipSheetActions';
import { freezeAtPlayhead, toggleClipEffect } from '../clipEffectJobs';
import { rotateAboutCenter } from '../preview/previewMath';
import { setVideoFonts, useVideoFonts } from '../videoFonts';
import { closeVideoWriter, useVideoWriter } from '../videoWriter';
import VideoSection from './VideoSection';
import { showVideoSection } from './videoDesk';
import { FACE_SWAP } from '../../../utils/features';

interface Store {
  items: Clip[];
  activeItemId: string | null;
  selectedIds: string[];
  updateItem: (id: string, patch: object) => void;
  removeItem: (id: string) => void;
  removeItems: (ids: string[]) => void;
  duplicateItem: (id: string) => void;
  duplicateItems: (ids: string[]) => void;
  clearPicked: () => void;
  moveLayer: (id: string, by: number) => void;
}
const store = () => useEditorStore.getState() as unknown as Store;

const TITLES: Record<ClipType, string> = { video: 'Video', image: 'Photo', sticker: 'Sticker', text: 'Text', audio: 'Sound' };
// As the phone's writing mode (VideoTextWriter): sizes in stage units, a new text at 100.
const SIZE_RANGE: [number, number] = [16, 300];

function IconButton({ label, title = label, Icon, onClick, danger }: { label: string; title?: string; Icon: LucideIcon; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" className={`de-icon-btn de-icon-btn--small${danger ? ' de-icon-btn--danger' : ''}`} aria-label={label} title={title} onClick={onClick}>
      <Icon size={16} strokeWidth={2} />
    </button>
  );
}

// A text's words, typed here instead of in the phone's writing mode: what opens that mode (Add text, a second click
// on the text) puts the cursor here with the words selected. Left empty, the text goes.
function Words({ item }: { item: TextClip }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const writingId = useVideoWriter((s) => s.writingId);
  const words = item.text || '';
  useEffect(() => {
    if (writingId !== item.id) return;
    ref.current?.focus();
    ref.current?.select();
    closeVideoWriter();
  }, [writingId, item.id]);
  // The field is as tall as its words.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [words]);
  const onBlur = (e: FocusEvent) => {
    if (!words.trim() && !(e.relatedTarget as HTMLElement | null)?.closest('.de-inspector')) store().removeItem(item.id);
  };
  return (
    <textarea
      ref={ref}
      className="de-words"
      aria-label="Words"
      placeholder="Type your text"
      rows={2}
      value={words}
      onChange={(e) => store().updateItem(item.id, { text: e.target.value })}
      onBlur={onBlur}
      onKeyDown={(e) => {
        if (e.key === 'Escape') e.currentTarget.blur();
      }}
    />
  );
}

const TEXT_GROUPS: { id: string; title: string; sections: TextSection[]; shut?: boolean }[] = [
  { id: 'text-font', title: 'Font', sections: ['font', 'format', 'size'] },
  { id: 'text-color', title: 'Color', sections: ['color', 'outline', 'shadow', 'box'] },
  { id: 'text-effects', title: 'Effects and spacing', sections: ['effects', 'spacing'] },
  { id: 'text-styles', title: 'Saved styles', sections: ['styles'], shut: true },
];

function TextSections({ item }: { item: TextClip }) {
  const fonts = useVideoFonts((s) => s.fonts);
  const set = (patch: object) => store().updateItem(item.id, patch);
  const group = (g: (typeof TEXT_GROUPS)[number]) => (
    <VideoSection key={g.id} id={g.id} title={g.title} shut={g.shut} className={`de-${g.id} ie-tool-sheet`}>
      <TextControls caption={item as unknown as TextCaption} part={null} only={g.sections} colorTab="color" set={set} live={set} onText={(text) => set({ text })} customFonts={fonts} onCustomFonts={setVideoFonts} sizeRange={SIZE_RANGE} banner={false} />
    </VideoSection>
  );
  return (
    <>
      {item.isBreakingNews && <VideoSection id="v-news" title="News bar"><VideoNewsPanel item={item} /></VideoSection>}
      {TEXT_GROUPS.slice(0, 2).map(group)}
      <VideoSection id="v-animate" title="Animate"><AnimationPanel item={item} /></VideoSection>
      {TEXT_GROUPS.slice(2).map(group)}
      <VideoSection id="v-bubble" title="Bubble" shut><VideoBubblePanel item={item} /></VideoSection>
    </>
  );
}

// Freeze, Reverse and Boomerang, then the zoom punches.
function EffectButtons({ item }: { item: VideoClip }) {
  const inside = useEditorStore((s: { playhead: number }) => s.playhead >= item.startMs && s.playhead <= item.endMs);
  const tile = (label: string, Icon: LucideIcon, onClick: () => void, { on, title, disabled }: { on?: boolean; title?: string; disabled?: boolean } = {}) => (
    <button type="button" className={`vt-tool-tile${on ? ' is-on' : ''}`} aria-pressed={on} title={title || label} disabled={disabled} onClick={onClick}>
      <span className="vt-tool-tile-icon"><Icon size={18} strokeWidth={2} aria-hidden="true" /></span>
      <span className="vt-tool-tile-label">{label}</span>
    </button>
  );
  return (
    <div className="vt-tool-tiles">
      {tile('Freeze', Snowflake, () => freezeAtPlayhead(item, (useEditorStore.getState() as { playhead: number }).playhead), { disabled: !inside, title: inside ? 'Freeze the frame at the playhead' : 'Move the playhead onto this clip to freeze a frame' })}
      {tile('Reverse', Rewind, () => toggleClipEffect(item, 'reverse'), { on: item.effect === 'reverse' })}
      {tile('Boomerang', Repeat, () => toggleClipEffect(item, 'boomerang'), { on: item.effect === 'boomerang' })}
    </div>
  );
}

const transitionSection = (item: VideoClip | ImageClip | StickerClip, items: Clip[]): ReactNode => (
  previousClip(items, item) ? <VideoSection id="v-transition" title="Transition"><TransitionPanel item={item} /></VideoSection> : null
);

function VideoSections({ item, items }: { item: VideoClip; items: Clip[] }) {
  return (
    <>
      <VideoSection id="v-speed" title="Speed"><SpeedPanel item={item} /></VideoSection>
      <VideoSection id="v-volume" title="Volume"><VolumePanel item={item} /></VideoSection>
      {transitionSection(item, items)}
      <VideoSection id="v-fit" title="Fit"><PlacePanel item={item} /></VideoSection>
      <VideoSection id="v-filter" title="Filters" action={videoFiltersReset(item)}><VideoFilterPanel item={item as never} /></VideoSection>
      <VideoSection id="v-effects" title="Effects"><EffectButtons item={item} /></VideoSection>
      <VideoSection id="v-punch" title="Zoom punch" shut action={punchesClear(item)}><PunchPanel item={item} /></VideoSection>
      <VideoSection id="v-crop" title="Crop" shut action={cropReset(item)}><CropPanel item={item as never} /></VideoSection>
      <VideoSection id="v-flip" title="Flip" shut><FlipPanel item={item} /></VideoSection>
      <VideoSection id="v-opacity" title="Opacity" shut><OpacityPanel item={item} /></VideoSection>
      <VideoSection
        id="v-green"
        title="Green screen"
        shut={!item.chromaKey}
        aside={<Switch label="Green screen" checked={Boolean(item.chromaKey)} onChange={(on: boolean) => store().updateItem(item.id, { chromaKey: on ? { ...DEFAULT_CHROMA_KEY, color: 'auto' } : null })} />}
      >
        {item.chromaKey ? <GreenScreenPanel item={item} /> : <p className="vt-panel-hint">Clears a plain coloured background, so what’s under the clip shows through.</p>}
      </VideoSection>
      {item.bgRemoval && <VideoSection id="v-cutout" title="Background" aside={<VideoBackgroundAside item={item} />}><VideoBackgroundPanel item={item} /></VideoSection>}
      {FACE_SWAP && <VideoSection id="v-face" title="Face swap" shut><FaceSwapPanel item={item} /></VideoSection>}
    </>
  );
}

function PhotoSections({ item, items }: { item: ImageClip; items: Clip[] }) {
  return (
    <>
      <VideoSection id="v-photo" title="Photo"><PhotoMorePanel item={item} onOpen={() => showVideoSection('v-crop')} /></VideoSection>
      {item.slotIndex !== undefined && <VideoSection id="v-fit" title="Fit"><PlacePanel item={item} /></VideoSection>}
      <VideoSection id="v-motion" title="Motion"><MotionPanel item={item} /></VideoSection>
      {transitionSection(item, items)}
      <VideoSection id="v-photo-bg" title="Background"><PhotoBackgroundPanel item={item} /></VideoSection>
      <VideoSection id="v-photo-filter" title="Filters" action={photoFiltersReset(item)}><PhotoFiltersPanel item={item} /></VideoSection>
      <VideoSection id="v-crop" title="Crop" shut action={cropReset(item)}><CropPanel item={item as never} /></VideoSection>
      {FACE_SWAP && <VideoSection id="v-face" title="Face swap" shut><FaceSwapPanel item={item as never} /></VideoSection>}
    </>
  );
}

function StickerSections({ item, items }: { item: StickerClip; items: Clip[] }) {
  return (
    <>
      <VideoSection id="v-sticker" title="Sticker" aside={<StickerFlipAside item={item} />}><StickerEditPanel item={item} /></VideoSection>
      {!isGifSticker(item) && <VideoSection id="v-diecut" title="Die-cut" aside={<StickerDieCutAside item={item} />}><StickerDieCutPanel item={item} /></VideoSection>}
      {transitionSection(item, items)}
      <VideoSection id="v-crop" title="Crop" shut action={cropReset(item)}><CropPanel item={item as never} /></VideoSection>
    </>
  );
}

// Nothing selected: the video itself.
function CanvasSections() {
  return (
    <>
      <VideoSection id="v-background" title="Background"><BackgroundPanel /></VideoSection>
      <VideoSection id="v-bands" title="Header and footer"><VideoBandsPanel /></VideoSection>
      <VideoSection id="v-watermark" title="Watermark" aside={<WatermarkAside />}><WatermarkPanel /></VideoSection>
      <VideoSection id="v-endcard" title="End card" shut><EndCardPanel /></VideoSection>
    </>
  );
}

function Header({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="de-inspector-head">
      <h2 className="de-panel-title">{title}</h2>
      {children && <div className="de-inspector-actions">{children}</div>}
    </header>
  );
}

// The right of the desktop video editor: the selected clip's settings, all in one place (the phone has a sheet for
// each), or with nothing selected the video's own.
export default function VideoInspector() {
  const items = useEditorStore((s: Store) => s.items);
  const activeId = useEditorStore((s: Store) => s.activeItemId);
  const selectedIds = useEditorStore((s: Store) => s.selectedIds);
  const item: Clip | undefined = items.find((i: Clip) => i.id === activeId);
  const picked = selectedIds.filter((id: string) => items.some((i: Clip) => i.id === id));

  if (picked.length) {
    return (
      <aside className="de-inspector vtd-inspector" aria-label="Selected clips">
        <Header title={`${picked.length} ${picked.length === 1 ? 'clip' : 'clips'} selected`}>
          <IconButton label="Duplicate" Icon={Copy} onClick={() => store().duplicateItems(picked)} />
          <IconButton label="Delete" Icon={Trash2} danger onClick={() => store().removeItems(picked)} />
        </Header>
        <p className="de-note de-note--panel">Drag one of them to move them together. Shift-click a clip to add it or take it away.</p>
        <div className="de-panel-lead"><button type="button" className="de-wide-btn" onClick={() => store().clearPicked()}>Clear selection</button></div>
      </aside>
    );
  }

  const title = item ? TITLES[item.type] : 'Video settings';
  const hidden = Boolean(item && 'hidden' in item && item.hidden);
  return (
    <aside className="de-inspector vtd-inspector ie-panels--sheet" aria-label={item ? `${title} settings` : title}>
      <Header title={title}>
        {item && (
          <>
            {item.type !== 'audio' && (
              <>
                <IconButton label="Bring forward" Icon={BringToFront} onClick={() => store().moveLayer(item.id, 1)} />
                <IconButton label="Send back" Icon={SendToBack} onClick={() => store().moveLayer(item.id, -1)} />
                {item.type === 'sticker' && <IconButton label="Rotate 90°" Icon={RotateCw} onClick={() => store().updateItem(item.id, rotateAboutCenter(item, ((item.rotation || 0) + 90) % 360))} />}
                <IconButton label={hidden ? 'Show' : 'Hide'} Icon={hidden ? EyeOff : Eye} onClick={() => store().updateItem(item.id, { hidden: !hidden })} />
              </>
            )}
            <IconButton label="Duplicate" title="Duplicate (Ctrl+D)" Icon={Copy} onClick={() => store().duplicateItem(item.id)} />
            <IconButton label="Delete" title="Delete (Del)" Icon={Trash2} danger onClick={() => store().removeItem(item.id)} />
          </>
        )}
      </Header>
      {/* Another kind of clip starts at the top of its settings. */}
      <div className="de-inspector-body" key={item?.type || 'canvas'}>
        {item?.type === 'text' && <div className="de-words-wrap"><Words key={item.id} item={item} /></div>}
        {item?.type === 'text' && <TextSections item={item} />}
        {item?.type === 'video' && <VideoSections key={item.id} item={item} items={items} />}
        {item?.type === 'image' && <PhotoSections key={item.id} item={item} items={items} />}
        {item?.type === 'sticker' && <StickerSections item={item} items={items} />}
        {item?.type === 'audio' && <VideoSection id="v-volume" title="Volume"><VolumePanel item={item as AudioClip} /></VideoSection>}
        {!item && <CanvasSections />}
      </div>
    </aside>
  );
}
