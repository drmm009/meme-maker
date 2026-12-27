import { useImperativeHandle, useLayoutEffect, useRef, useState, type ComponentType, type Ref } from 'react';
import {
  Type, Sticker, Smile, LayoutGrid, Image as ImageIcon, Clapperboard, Music, Link2,
  ArrowLeft, ArrowRight, Gauge, Volume1, Volume2, VolumeX, RotateCw, Crop, Copy, Trash2,
  Scissors, WandSparkles, Sparkles, ImagePlay, PaintBucket, Zap, Snowflake, Rewind, Repeat, ZoomIn, BringToFront, SendToBack, Mic, ArrowRightLeft, Frame, Upload, Library, Video, Captions, Expand, Blend, FlipHorizontal2, Move, ListChecks, X, AtSign, Flag, Layers, ScanFace, Ellipsis, Wand, Settings2, SquarePen, PenLine, LayoutTemplate, Newspaper
} from 'lucide-react';
import { Sheet } from '../ui';
import type { SheetAction } from '../ui/Sheet';
import DeckBar, { type DeckTool } from './DeckBar';
import { BackgroundIcon, BubbleIcon, FiltersIcon, HeaderFooterIcon } from '../editor/panels/editorIcons';
import { useSmoothHeight } from '../editor/panels/useSmoothHeight';
import { useEditorStore, type ClipPatch } from '../../store/useVideoEditorStore';
import { clipOpacity, type Clip, type ClipFields, type ClipType } from '../../model/videoProject';
import { clipCrop, isCropped } from '../../utils/clipCrop';
import CropPanel from './CropPanel';
import VideoFilterPanel from './VideoFilterPanel';
import { SpeedPanel, VolumePanel } from './SpeedVolumePanels';
import CaptionsPanel from './CaptionsPanel';
import { AnimationPanel, FlipPanel, MotionPanel, PlacePanel, TransitionPanel } from './ClipLookPanels';
import { GreenScreenPanel, OpacityPanel, PunchPanel } from './ClipEffectPanels';
import { cropReset, greenScreenOff, punchesClear, videoFiltersReset } from './clipSheetActions';
import FaceSwapPanel from './FaceSwapPanel';
import WatermarkPanel, { WatermarkAside } from './WatermarkPanel';
import VideoLinkPanel from './VideoLinkPanel';
import { openVideoWriter } from './videoWriter';
import { addSound } from './addToTimeline';
import { sayNote } from './videoNote';
import { StickerDieCutAside, StickerDieCutPanel, StickerEditPanel, StickerFlipAside } from './StickerLookPanel';
import { PhotoBackgroundPanel, PhotoFiltersPanel, PhotoMorePanel } from './PhotoLookPanel';
import { photoFiltered, photoFiltersReset } from './photoFilters';
import { isPhotoFramed } from '../../utils/photoLook';
import { isGifSticker } from '../../utils/stickerLook';
import { freezeAtPlayhead, toggleClipEffect } from './clipEffectJobs';
import { BackgroundPanel, EndCardPanel } from './CanvasPanels';
import VoicePanel from './VoicePanel';
import { VideoBackgroundAside, VideoBackgroundPanel } from './VideoBackgroundPanel';
import VideoBandsPanel from './VideoBandsPanel';
import VideoMemeStylePanel from './VideoMemeStylePanel';
import VideoNewsPanel from './VideoNewsPanel';
import VideoBubblePanel from './VideoBubblePanel';
import { PHOTO_MOTIONS } from '../../utils/photoMotion';
import { FILTER_PRESETS } from '../../utils/clipFilters';
import { CLIP_FX } from '../../utils/clipFx';
import { TRANSITIONS, previousClip } from '../../utils/clipTransitions';
import { rotateAboutCenter } from './preview/previewMath';
import { DEFAULT_CHROMA_KEY } from '../../utils/chromaKey';
import { FACE_SWAP, SOCIAL_VIDEO_LINKS } from '../../utils/features';
import { SOUND_EFFECTS } from '../../data/soundEffects';
import { canSwap, swapped } from '../../utils/retime';
import { hasGiphyKey } from '../../services/giphy';

type ToolIcon = NonNullable<DeckTool['Icon']>;
// A tile in a `sources` sheet: where to get something from.
interface Source { kind: string; label: string; sub: string; Icon: ToolIcon }
interface DockTool { kind: string; label: string; Icon: ToolIcon; title: string; sources?: Source[]; panel?: boolean }
type Toggle = (name: string, keepOpen?: boolean) => void;

// What a sheet's panel (and its Aside) is given. Each sheet opens only for the kind of clip it
// handles (or with nothing selected), so the table below holds every panel alike (props `never`),
// and the one place that draws them hands them these.
interface SheetPanelProps {
  item: Clip | undefined;
  onMore: () => void;
  onOpen: (name: string) => void;
  onClose: () => void;
}
interface SheetSpec {
  title: string;
  Icon: ComponentType<{ size?: number; strokeWidth?: number }>;
  Panel?: ComponentType<never>;
  Aside?: ComponentType<never>;
  // The heading's button, for the clip the sheet is open for.
  action?: (item: never) => SheetAction;
  global?: boolean;
  tall?: boolean;
  tiles?: keyof typeof VIDEO_TILES;
  sources?: Source[];
}

// The add tools: one flat row in the bottom bar, scrolling sideways when they don't fit (new tools
// go here). A `panel` tool opens its settings sheet, a `sources` tool a small sheet of tiles for
// where to get it from (a tile that names a settings sheet opens it); the rest add straight away.
const DOCK: DockTool[] = [
  { kind: 'videos', label: 'Video', Icon: Video, title: 'Add video', sources: [
    { kind: 'video', label: 'Upload', sub: 'From your phone', Icon: Upload },
    { kind: 'link', label: 'Link', sub: SOCIAL_VIDEO_LINKS ? 'TikTok, Reels, Shorts' : 'To a video file', Icon: Link2 },
    { kind: 'clips', label: 'Clips', sub: 'Meme video clips', Icon: Clapperboard },
  ] },
  { kind: 'image', label: 'Photo', Icon: ImageIcon, title: 'Add photo', sources: [
    { kind: 'photo', label: 'Upload', sub: 'From your phone', Icon: Upload },
    { kind: 'templates', label: 'Templates', sub: 'Meme pictures', Icon: LayoutGrid },
  ] },
  { kind: 'text', label: 'Text', Icon: Type, title: 'Add text' },
  { kind: 'addsticker', label: 'Stickers', Icon: Sticker, title: 'Add sticker', sources: [
    { kind: 'stickers', label: 'Meme', sub: 'Stickers', Icon: Sticker },
    { kind: 'emoji', label: 'Emoji', sub: 'Every emoji', Icon: Smile },
    { kind: 'gifs', label: 'GIFs', sub: 'Animated', Icon: ImagePlay },
  ] },
  { kind: 'addsound', label: 'Sounds', Icon: Music, title: 'Add sound', sources: [
    { kind: 'sfx', label: 'Top sounds', sub: 'One tap each', Icon: Zap },
    { kind: 'sounds', label: 'All sounds', sub: 'The library', Icon: Library },
    { kind: 'audio', label: 'Upload', sub: 'From your phone', Icon: Upload },
  ] },
  { kind: 'voice', label: 'Voice', Icon: Mic, title: 'Record a voiceover', panel: true },
  { kind: 'captions', label: 'Subtitles', Icon: Captions, title: 'Auto captions', panel: true },
  { kind: 'canvas', label: 'Canvas', Icon: Frame, title: 'Canvas', sources: [
    { kind: 'memestyle', label: 'Meme style', sub: 'Caption layouts', Icon: LayoutTemplate },
    { kind: 'background', label: 'Background', sub: 'Colour', Icon: PaintBucket },
    { kind: 'bands', label: 'Header & footer', sub: 'Caption bars', Icon: HeaderFooterIcon },
    { kind: 'watermark', label: 'Watermark', sub: 'Your name', Icon: AtSign },
    { kind: 'endcard', label: 'End card', sub: 'At the end', Icon: Flag },
  ] },
];

const MIN_SPLIT_MS = 100;

const update = (id: string, patch: ClipPatch) => useEditorStore.getState().updateItem(id, patch);

// The meme sounds people reach for most, one tap each.
const QUICK_SFX_IDS = ['vine_boom', 'bruh', 'airhorn', 'emotional_damage', 'metal_pipe', 'bonk', 'huh', 'anime_wow', 'faah', 'own_ouch'];
type Sound = (typeof SOUND_EFFECTS)[number];
const QUICK_SFX = QUICK_SFX_IDS.map((id) => SOUND_EFFECTS.find((s) => s.id === id)).filter((s): s is Sound => Boolean(s));

const shortName = (s: Sound) => s.name.replace(/\s*\(.*\)$/, '');

function SfxPanel({ onMore }: { onMore: () => void }) {
  const [justAdded, setJustAdded] = useState<string | null>(null);
  const add = (sound: Sound) => {
    addSound({ type: 'audio', url: sound.url, name: sound.name, durationMs: sound.durationMs || 3000, icon: sound.icon }, shortName(sound));
    try { new Audio(sound.url).play().catch(() => {}); } catch { /* preview is optional */ }
    setJustAdded(sound.id);
    setTimeout(() => setJustAdded((id) => (id === sound.id ? null : id)), 900);
  };
  return (
    <div className="vt-chip-row">
      {QUICK_SFX.map((s) => (
        <button key={s.id} type="button" className={`vt-chip${justAdded === s.id ? ' is-on' : ''}`} onClick={() => add(s)}>
          <span aria-hidden="true">{s.icon}</span>
          <span>{shortName(s)}</span>
        </button>
      ))}
      <button type="button" className="vt-chip" onClick={onMore}><Music size={14} /> All sounds</button>
    </div>
  );
}

// Every settings sheet: its title, the icon beside it, and what it shows (for the selected clip, or for nothing selected).
const SHEETS: Record<string, SheetSpec> = {
  // A sticker's, as the image editor's (StickerLookPanel); `Aside` goes beside the heading.
  sticker: { title: 'Sticker', Icon: SquarePen, Panel: StickerEditPanel, Aside: StickerFlipAside },
  diecut: { title: 'Die-cut', Icon: Sticker, Panel: StickerDieCutPanel, Aside: StickerDieCutAside },
  // A photo's, as the image editor's (PhotoLookPanel); `action` is the heading's button.
  photobg: { title: 'Background', Icon: BackgroundIcon, Panel: PhotoBackgroundPanel },
  photofilter: { title: 'Filters', Icon: FiltersIcon, Panel: PhotoFiltersPanel, action: photoFiltersReset, tall: true },
  photomore: { title: 'Photo', Icon: Ellipsis, Panel: PhotoMorePanel },
  animation: { title: 'Animate', Icon: Sparkles, Panel: AnimationPanel },
  speed: { title: 'Speed', Icon: Gauge, Panel: SpeedPanel },
  place: { title: 'Fit', Icon: Expand, Panel: PlacePanel },
  opacity: { title: 'Opacity', Icon: Blend, Panel: OpacityPanel },
  crop: { title: 'Crop', Icon: Crop, Panel: CropPanel, action: cropReset, tall: true },
  flip: { title: 'Flip', Icon: FlipHorizontal2, Panel: FlipPanel },
  motion: { title: 'Photo motion', Icon: Move, Panel: MotionPanel },
  volume: { title: 'Volume', Icon: Volume2, Panel: VolumePanel },
  greenscreen: { title: 'Green screen', Icon: WandSparkles, Panel: GreenScreenPanel, action: greenScreenOff },
  bgremove: { title: 'Background', Icon: BackgroundIcon, Panel: VideoBackgroundPanel, Aside: VideoBackgroundAside },
  punch: { title: 'Zoom punch', Icon: ZoomIn, Panel: PunchPanel, action: punchesClear },
  // `tall`: floats up over the timeline, and the preview if it must (its choices don't need it in
  // view); the others take the timeline's place, below the play button and the preview.
  faceswap: { title: 'Face swap', Icon: ScanFace, Panel: FaceSwapPanel, tall: true },
  filter: { title: 'Filters', Icon: FiltersIcon, Panel: VideoFilterPanel, action: videoFiltersReset, tall: true },
  transition: { title: 'Transition', Icon: ArrowRightLeft, Panel: TransitionPanel },
  background: { title: 'Background', Icon: PaintBucket, Panel: BackgroundPanel },
  bands: { title: 'Header & footer', Icon: HeaderFooterIcon, Panel: VideoBandsPanel },
  // A text's bubble styles, as the image editor's Bubble (VideoBubblePanel).
  bubble: { title: 'Bubbles', Icon: BubbleIcon, Panel: VideoBubblePanel },
  // A Breaking news text's channel and ticker (VideoNewsPanel).
  news: { title: 'News bar', Icon: Newspaper, Panel: VideoNewsPanel },
  // The image editor's Meme style for video: the bars and a styled text together.
  memestyle: { title: 'Meme style', Icon: LayoutTemplate, Panel: VideoMemeStylePanel },
  // Not a clip's: its `Aside` (the on/off switch) shows with nothing selected (`global`).
  watermark: { title: 'Watermark', Icon: AtSign, Panel: WatermarkPanel, Aside: WatermarkAside, global: true },
  endcard: { title: 'End card', Icon: Flag, Panel: EndCardPanel },
  sfx: { title: 'Top sounds', Icon: Zap, Panel: SfxPanel },
  voice: { title: 'Voiceover', Icon: Mic, Panel: VoicePanel },
  captions: { title: 'Auto captions', Icon: Captions, Panel: CaptionsPanel },
  // Add video > Link: a pasted video link loads onto the timeline (closing the sheet).
  link: { title: 'Video from a link', Icon: Link2, Panel: VideoLinkPanel },
  arrange: { title: 'Arrange', Icon: Layers, Panel: ArrangePanel },
  // A video's tile sheets (VIDEO_TILES).
  effects: { title: 'Effects', Icon: Wand, tiles: 'effects' },
  adjust: { title: 'Adjust', Icon: Settings2, tiles: 'adjust' },
};

// A video has too many tools for one row: the everyday ones stay on it (VIDEO_ROW), Green screen and
// Face swap among them, the rest go in two sheets of tiles, Effects and Adjust, each a button on the
// row lit while any of its tools is on. Its Mute is in the Volume sheet. Background removal is off
// the menus for now; a clip that already has it keeps a Background tile to turn it off.
const VIDEO_TILES: Record<'effects' | 'adjust', { label: string; Icon: ToolIcon; ids: string[] }> = {
  effects: { label: 'Effects', Icon: Wand, ids: ['freeze', 'reverse', 'boomerang', 'punch', 'bgremove'] },
  adjust: { label: 'Adjust', Icon: Settings2, ids: ['crop', 'place', 'flip', 'opacity'] },
};
// Cutting and timing first (Split, Speed, Volume), then the picture (Adjust, Filters, Effects,
// Transition), the AI tools (Green screen, Face swap), then the clip itself (Duplicate, Select,
// Arrange, Delete).
const VIDEO_ROW = ['split', 'speed', 'volume', 'adjust', 'filter', 'effects', 'transition', 'greenscreen', 'faceswap', 'duplicate', 'select', 'arrange', 'delete'];

function videoRow(tools: DeckTool[], sheet: string | null, toggle: Toggle): DeckTool[] {
  const groups = Object.entries(VIDEO_TILES).map(([id, { label, Icon, ids }]): DeckTool => ({
    id, label, Icon,
    active: sheet === id || tools.some((t) => ids.includes(t.id) && t.active),
    onClick: () => toggle(id),
  }));
  return [...tools, ...groups]
    .filter((t) => VIDEO_ROW.includes(t.id))
    .sort((a, b) => VIDEO_ROW.indexOf(a.id) - VIDEO_ROW.indexOf(b.id));
}

// A sheet of a video's tools as tiles (Effects, Adjust): an on/off tool lit while on; one with
// settings opens its sheet in the tiles' place.
function ToolTiles({ tools }: { tools: DeckTool[] }) {
  return (
    <div className="vt-tool-tiles">
      {tools.map(({ id, label, title, Icon, active, onClick }) => (
        <button key={id} type="button" className={`vt-tool-tile${active ? ' is-on' : ''}`} title={title || label} aria-pressed={active} onClick={onClick}>
          <span className="vt-tool-tile-icon">{Icon && <Icon size={20} strokeWidth={2} aria-hidden="true" />}</span>
          <span className="vt-tool-tile-label">{label}</span>
        </button>
      ))}
    </div>
  );
}

// The Volume button's speaker shows the clip's level: crossed out when muted or silent, one wave
// when quiet, two otherwise.
const volumeIcon = (item: { volume?: number; muted?: boolean }) => {
  const level = typeof item.volume === 'number' && Number.isFinite(item.volume) ? item.volume : 1;
  if (item.muted || level === 0) return VolumeX;
  return level < 0.5 ? Volume1 : Volume2;
};

// A photo's row, as a video's: Split first, then the look (Filters, Background), how it moves
// (Motion, Transition), the AI tool (Face swap), More (mirror, crop, replace, look), then the clip
// itself (Duplicate, Select, Arrange, Delete). A photo is placed and turned on the preview.
const IMAGE_ROW = ['split', 'filter', 'background', 'motion', 'transition', 'faceswap', 'place', 'more', 'duplicate', 'select', 'arrange', 'delete'];
// A sticker's, the same way: Split, its look (Edit, Die-cut), its shape and turn (Crop, Flip,
// Rotate), then the clip itself.
const STICKER_ROW = ['split', 'edit', 'diecut', 'crop', 'flip', 'rotate', 'transition', 'duplicate', 'select', 'arrange', 'delete'];
const ROWS: Partial<Record<ClipType, string[]>> = { image: IMAGE_ROW, sticker: STICKER_ROW };

// The selected clip's tools for the bottom bar, all in one row: what this kind of clip can do (each
// setting opens its sheet, its button lit while open or while the setting is on), then Split,
// Arrange (a sheet) and Delete; a video's laid out by videoRow.
interface ToolContext { sheet: string | null; toggle: Toggle; items: Clip[] }

function clipTools(item: Clip, { sheet, toggle, items }: ToolContext): DeckTool[] {
  // (Where the playhead is, is only asked for on a tap: it moves with every frame of the video, and the tools are
  // not to be drawn again for each.)
  const store = useEditorStore.getState;
  // Whichever of these fields this kind of clip has.
  const f: ClipFields = item;
  const opens = (name: string, on = false) => ({ active: sheet === name || on, onClick: () => toggle(name) });
  const tools: DeckTool[] = [];
  if (item.type === 'text') {
    // As the image editor's text: Edit opens the writing mode (VideoTextWriter), where the words and
    // every text tool are.
    tools.push(
      { id: 'edit', label: 'Edit', title: 'Edit the words, font, colour and effects', Icon: PenLine, onClick: () => openVideoWriter(item.id) },
      // A Breaking news bar's channel and ticker.
      ...(item.isBreakingNews ? [{ id: 'news', label: 'News bar', title: 'The channel and ticker', Icon: Newspaper, ...opens('news') }] : []),
      { id: 'bubble', label: 'Bubble', title: item.bubbleStyle ? 'Bubble style' : 'Make it a speech bubble', Icon: BubbleIcon, ...opens('bubble', Boolean(item.bubbleStyle)) },
      { id: 'animate', label: 'Animate', Icon: Sparkles, ...opens('animation', Boolean(item.animation)) },
    );
  }
  if (item.type === 'sticker') {
    // As the image editor's sticker bar: Edit (size, opacity, shadow, flip) and Die-cut.
    tools.push({ id: 'edit', label: 'Edit', title: 'Size, opacity, shadow and flip', Icon: SquarePen, ...opens('sticker') });
    if (!isGifSticker(item)) tools.push({ id: 'diecut', label: 'Die-cut', title: item.dieCut ? 'Die-cut border (on)' : 'Add die-cut border', Icon: Sticker, ...opens('diecut', Boolean(item.dieCut)) });
  }
  if (item.type === 'image') {
    // As the image editor's photo bar: Face swap, Background, Filters and More (mirror, crop,
    // replace and the look).
    const more = Boolean(item.flipX || item.flipY || isCropped(clipCrop(item)) || isPhotoFramed(item) || clipOpacity(item) < 1);
    tools.push(
      ...(FACE_SWAP ? [{ id: 'faceswap', label: 'Face swap', title: 'Face swap with AI', Icon: ScanFace, ...opens('faceswap', Boolean(item.faceSwapOf)) }] : []),
      { id: 'background', label: 'Background', title: 'Background blur and background removal', Icon: BackgroundIcon, ...opens('photobg', (item.bgBlur || 0) > 0 || Boolean(item.originalUrl)) },
      { id: 'filter', label: 'Filters', Icon: FiltersIcon, ...opens('photofilter', photoFiltered(item)) },
      { id: 'more', label: 'More', title: 'More: mirror, crop, replace, look', Icon: Ellipsis, ...opens('photomore', more) },
    );
    // A photo in a grid layout's panel: fit, fill or stretch it to the panel (PlacePanel).
    if (item.slotIndex !== undefined) {
      tools.push({ id: 'place', label: 'Fit', title: 'Fit, fill or stretch to its panel', Icon: Expand, ...opens('place') });
    }
  }
  if (item.type === 'video') {
    const rate = item.playbackRate || 1;
    const freeze = () => {
      const { playhead } = store();
      if (playhead >= item.startMs && playhead <= item.endMs) freezeAtPlayhead(item, playhead);
      else sayNote('Play or scroll to a moment of this clip first.', 'hint');
    };
    tools.push(
      { id: 'speed', label: `${rate}×`, title: 'Speed', Icon: Gauge, ...opens('speed', rate !== 1) },
      { id: 'greenscreen', label: 'Green screen', Icon: WandSparkles, active: sheet === 'greenscreen' || Boolean(item.chromaKey), onClick: () => {
        if (!item.chromaKey) update(item.id, { chromaKey: { ...DEFAULT_CHROMA_KEY, color: 'auto' } });
        toggle('greenscreen', !item.chromaKey);
      } },
      { id: 'freeze', label: 'Freeze', Icon: Snowflake, title: 'Freeze the frame at the playhead', onClick: freeze },
      { id: 'reverse', label: 'Reverse', Icon: Rewind, active: item.effect === 'reverse', onClick: () => toggleClipEffect(item, 'reverse') },
      { id: 'boomerang', label: 'Boomerang', Icon: Repeat, active: item.effect === 'boomerang', onClick: () => toggleClipEffect(item, 'boomerang') },
      { id: 'punch', label: 'Punch', Icon: ZoomIn, ...opens('punch', Boolean(item.punches?.length)) },
      ...(FACE_SWAP ? [{ id: 'faceswap', label: 'Face swap', Icon: ScanFace, ...opens('faceswap', item.effect === 'faceswap') }] : []),
    );
    if (item.bgRemoval) {
      tools.push({ id: 'bgremove', label: 'Background', title: 'Background removal (on)', Icon: BackgroundIcon, ...opens('bgremove', true) });
    }
  }
  if (previousClip(items, item)) {
    const label = TRANSITIONS.find((t) => t.id === f.transitionIn?.type)?.label;
    tools.push({ id: 'transition', label: label || 'Transition', Icon: ArrowRightLeft, ...opens('transition', Boolean(f.transitionIn?.type)) });
  }
  if (item.type === 'video' || item.type === 'audio') {
    tools.push(
      { id: 'volume', label: item.muted ? 'Muted' : 'Volume', title: 'Volume and fades', Icon: volumeIcon(item),
        ...opens('volume', Boolean(item.muted || (Number.isFinite(item.volume) && item.volume !== 1) || item.fadeInMs || item.fadeOutMs)) },
    );
  }
  if (item.type === 'video') {
    const preset = FILTER_PRESETS.find((p) => p.id === (item.filter?.preset ?? null));
    const fx = CLIP_FX.find((f) => f.id === item.filter?.fx);
    const filtered = Boolean(item.filter && (item.filter.preset || item.filter.brightness || item.filter.contrast || item.filter.saturation || fx));
    // Named after the effect, else the look.
    tools.push({ id: 'filter', label: fx ? fx.label : filtered && preset?.id ? preset.label : 'Filters', Icon: FiltersIcon, ...opens('filter', filtered) });
  }
  if (item.type === 'video') {
    tools.push({ id: 'place', label: 'Fit', title: item.slotIndex !== undefined ? 'Fit, fill or stretch to its panel' : 'Fit, fill or stretch to the canvas', Icon: Expand, ...opens('place') });
  }
  // A photo's crop and flips are in its More.
  if (item.type === 'video' || item.type === 'sticker') {
    tools.push(
      { id: 'crop', label: 'Crop', Icon: Crop, ...opens('crop', isCropped(clipCrop(item))) },
      { id: 'flip', label: 'Flip', Icon: FlipHorizontal2, ...opens('flip', Boolean(item.flipX || item.flipY)) },
    );
  }
  if (item.type === 'image') {
    const motion = PHOTO_MOTIONS.find((m) => m.id === (item.motion || null));
    tools.push({ id: 'motion', label: item.motion && motion ? motion.label : 'Motion', title: 'Photo motion', Icon: Move, ...opens('motion', Boolean(item.motion)) });
  }
  if (item.type === 'sticker') {
    tools.push({ id: 'rotate', label: 'Rotate', Icon: RotateCw, onClick: () => update(item.id, rotateAboutCenter(item, ((item.rotation || 0) + 90) % 360)) });
  }
  // A text's opacity is in its Colour sheet, a sticker's in its Edit, a photo's in its More.
  if (item.type === 'video') {
    const opacity = clipOpacity(item);
    tools.push({ id: 'opacity', label: opacity < 1 ? `${Math.round(opacity * 100)}%` : 'Opacity', title: 'Opacity', Icon: Blend, ...opens('opacity', opacity < 1) });
  }
  const split = () => {
    const { playhead, splitItem } = store();
    if (playhead > item.startMs + MIN_SPLIT_MS && playhead < item.endMs - MIN_SPLIT_MS) splitItem(item.id, playhead);
    else sayNote('Play or scroll to where to split this clip first.', 'hint');
  };
  tools.push({ id: 'split', label: 'Split', Icon: Scissors, title: 'Split at the playhead', onClick: split });
  tools.push(
    { id: 'duplicate', label: 'Duplicate', title: 'A copy, right after it', Icon: Copy, onClick: () => store().duplicateItem(item.id) },
    { id: 'select', label: 'Select', title: 'Pick several clips', Icon: ListChecks, onClick: () => store().togglePicked(item.id) },
  );
  // A sound has no layer to move.
  if (item.type !== 'audio') tools.push({ id: 'arrange', label: 'Arrange', title: 'Play it earlier or later, bring it forward or send it back', Icon: Layers, ...opens('arrange') });
  tools.push({ id: 'delete', label: 'Delete', Icon: Trash2, danger: true, onClick: () => store().removeItem(item.id) });
  const row = ROWS[item.type];
  if (row) tools.sort((a, b) => row.indexOf(a.id) - row.indexOf(b.id));
  return tools;
}

// Arrange: the clip's layer order as two tiles, before them, for one that plays before or after another, its place among
// them. They keep the sheet open (tap again to move again). Duplicate and Select are on the toolbar.
function ArrangePanel({ item }: { item: Clip }) {
  const store = useEditorStore.getState;
  const items = useEditorStore((s) => s.items);
  const [sooner, later] = [canSwap(items, item.id, -1), canSwap(items, item.id, 1)];
  const swap = (dir: 1 | -1) => () => store().retime((all) => swapped(all, item.id, dir));
  const tiles = [
    ...(sooner || later ? [
      { id: 'sooner', label: 'Play earlier', sub: 'Before the clip before it', Icon: ArrowLeft, run: swap(-1), off: !sooner },
      { id: 'later', label: 'Play later', sub: 'After the clip after it', Icon: ArrowRight, run: swap(1), off: !later },
    ] : []),
    { id: 'forward', label: 'Bring forward', sub: 'One layer up', Icon: BringToFront, run: () => store().moveLayer(item.id, 1) },
    { id: 'back', label: 'Send back', sub: 'One layer down', Icon: SendToBack, run: () => store().moveLayer(item.id, -1) },
  ];
  return (
    <div className="vt-sources">
      {tiles.map(({ id, label, sub, Icon, run, off }: { id: string; label: string; sub: string; Icon: ToolIcon; run: () => void; off?: boolean }) => (
        <button key={id} type="button" className="vt-source" onClick={run} disabled={off}>
          <span className="vt-source-icon"><Icon size={18} strokeWidth={2.2} aria-hidden="true" /></span>
          <span className="vt-source-label">{label}</span>
          <span className="vt-source-sub">{sub}</span>
        </button>
      ))}
    </div>
  );
}

// The bar while several clips are picked: how many (tap to stop picking), Duplicate, Delete.
const pickedTools = (ids: string[]): DeckTool[] => {
  const store = useEditorStore.getState;
  return [
    { id: 'clear', label: `${ids.length} selected`, title: 'Stop selecting', Icon: X, onClick: () => store().clearPicked() },
    { id: 'duplicate', label: 'Duplicate', Icon: Copy, onClick: () => store().duplicateItems(ids) },
    { id: 'delete', label: 'Delete', Icon: Trash2, danger: true, onClick: () => store().removeItems(ids) },
  ];
};

// The `sources` tools' sheets (Video, Photo, Stickers, Sounds, Canvas), by tool.

const SOURCE_SHEETS: Record<string, SheetSpec> = Object.fromEntries(DOCK.filter((t) => t.sources).map((t) => [t.kind, { title: t.title, Icon: t.Icon, sources: t.sources }]));

// A timeline section's add tool (an empty section's icon, TimelinePanel), by section.
const SECTION_TOOLS: Record<ClipType, string> = { video: 'videos', image: 'image', text: 'text', sticker: 'addsticker', audio: 'addsound' };

// Where to get something from: compact tiles, two side by side, or three as columns. (GIFs need the key their search
// goes by.)
function SourcesPanel({ sources: all, onPick }: { sources: Source[]; onPick: (kind: string) => void }) {
  const sources = all.filter((s) => s.kind !== 'gifs' || hasGiphyKey());
  return (
    <div className={`vt-sources${sources.length === 3 ? ' vt-sources--3' : ''}`}>
      {sources.map(({ kind, label, sub, Icon }) => (
        <button key={kind} type="button" className="vt-source" onClick={() => onPick(kind)}>
          <span className="vt-source-icon"><Icon size={18} strokeWidth={2.2} aria-hidden="true" /></span>
          <span className="vt-source-label">{label}</span>
          <span className="vt-source-sub">{sub}</span>
        </button>
      ))}
    </div>
  );
}

// The bottom of the editor: one flat bar of tools under the timeline (DeckBar). It shows the add
// tools; a selected clip's tools take the same row after a Back (the only Back). A setting or a
// choice of where to add from opens a sheet in the bar's place that rises over the timeline (the bottom keeps its height, so
// the timeline and preview don't move).
export interface ToolRailHandle {
  openAdd: (section: ClipType) => void;
  openSheet: (name: string) => void;
}

interface ToolRailProps {
  onAdd: (kind: string) => void;
  timelineOpen?: boolean;
  ref?: Ref<ToolRailHandle>;
}

export default function ToolRail({ onAdd, timelineOpen = false, ref }: ToolRailProps) {
  const activeItem = useEditorStore((s) => s.items.find((i) => i.id === s.activeItemId));
  const items = useEditorStore((s) => s.items);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  // Picked clips still on the timeline (undo may have taken some away).
  const picked = selectedIds.filter((id) => items.some((i) => i.id === id));
  // A sheet belongs to the clip it was opened for (or to "nothing selected"); selecting another closes it.
  // One opened from a tile in another sheet (Opacity from Adjust, Background from Canvas) keeps that
  // sheet as its `parent`, and closing it goes back there.
  const [sheetState, setSheetState] = useState<{ id: string | null; name: string | null; parent: string | null }>({ id: null, name: null, parent: null });
  const ownerId = activeItem?.id ?? null;
  const sheet = sheetState.id === ownerId ? sheetState.name : null;
  const setSheet = (name: string | null) => setSheetState({ id: ownerId, name, parent: null });
  const closeSheet = () => setSheetState((s) => ({ ...s, name: s.parent, parent: null }));
  // After a tile in sheet `from` has run: if it opened a sheet of its own, closing that comes back to `from`.
  const cameFrom = (from: string | null) => setSheetState((s) => (s.name && s.name !== from ? { ...s, parent: from } : s));
  const toggle: Toggle = (name, keepOpen = false) => setSheet(sheet === name && !keepOpen ? null : name);
  const spec: SheetSpec | null = sheet ? SHEETS[sheet] || SOURCE_SHEETS[sheet] || null : null;
  // A tall sheet, or any sheet while the timeline is open, floats up over the timeline (and the
  // preview if it must), so the timeline stays open and the preview keeps its size. A short one with
  // the timeline closed takes the timeline's place in the page, so the preview (shrinking to fit) and
  // the play button stay in view.
  const floats = Boolean(spec?.tall) || (Boolean(spec) && timelineOpen);

  // The bottom's height without a sheet, kept while one is open (it then floats over the timeline,
  // never higher than the timeline's top, the element before it; with the timeline closed, as high
  // as its top would be when open, the clamp in .vt-editor.is-edit .vt-timeline-wrap).
  const wrapRef = useRef<HTMLDivElement>(null);
  const hasClip = Boolean(activeItem) || picked.length > 0;
  const [rest, setRest] = useState<{ height: number; room: number } | null>(null);
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el || spec) return undefined;
    const measure = () => {
      const openTimeline = Math.min(340, Math.max(200, window.innerHeight * 0.34));
      const timeline = Math.max((el.previousElementSibling as HTMLElement | null)?.offsetHeight || 0, openTimeline);
      setRest({ height: el.offsetHeight, room: el.offsetHeight + timeline });
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
    // Measured again as the bar's row changes (an observer may not have run yet when a sheet opens
    // straight after).
  }, [spec, hasClip]);
  // A short sheet grows the bottom up out of the bar (and shrinks it back on closing), so the preview
  // above resizes with it frame by frame, as when the timeline opens. A tall one floats, so it's left out.
  useSmoothHeight(wrapRef, floats, `${sheet}|${activeItem?.id ?? ''}|${picked.length}`);

  const runTool = (tool: DockTool) => {
    if (tool.panel || tool.sources) toggle(tool.kind);
    else {
      setSheet(null);
      onAdd(tool.kind);
    }
  };
  // ref.openAdd(section): a timeline section's add tool, as if tapped in the add tools (letting go
  // of a selected clip first, so its sheet shows).
  useImperativeHandle(ref, () => ({
    openAdd(section) {
      const tool = DOCK.find((t) => t.kind === SECTION_TOOLS[section]);
      if (!tool) return;
      useEditorStore.getState().setActiveItem(null);
      if (tool.panel || tool.sources) setSheetState({ id: null, name: tool.kind, parent: null });
      else onAdd(tool.kind);
    },
    // ref.openSheet(name): one of the sheets with nothing selected (the start prompt's Link, a
    // link pasted onto the editor).
    openSheet(name) {
      if (!SHEETS[name]) return;
      useEditorStore.getState().setActiveItem(null);
      setSheetState({ id: null, name, parent: null });
    },
  }));
  // A tile in a sources sheet: a settings sheet (Top sounds, Background…) opens in its place;
  // anything else is added (or its picker opened).
  const pickSource = (kind: string) => {
    if (SHEETS[kind]) setSheetState({ id: ownerId, name: kind, parent: sheet });
    else {
      setSheet(null);
      onAdd(kind);
    }
  };

  // The selected clip's tools: its row, and a video's Effects and Adjust tiles.
  const allTools = activeItem ? clipTools(activeItem, { sheet, toggle, items }) : [];

  // One row at a time: the picked clips' actions, the selected clip's tools, or the add tools.
  let bar;
  if (picked.length) {
    bar = <DeckBar ariaLabel="Selected clips" items={pickedTools(picked)} />;
  } else if (activeItem) {
    const tools = activeItem.type === 'video' ? videoRow(allTools, sheet, toggle) : allTools;
    bar = <DeckBar key="clip" scrollKey={`clip:${activeItem.id}`} ariaLabel="Clip tools" items={tools} back={{ label: 'Back', title: 'Done with this clip', onClick: () => useEditorStore.getState().setActiveItem(null) }} />;
  } else {
    bar = (
      <DeckBar key="add" scrollKey="add" ariaLabel="Add tools"
        items={DOCK.map((t) => ({ id: t.kind, label: t.label, title: t.title, Icon: t.Icon, onClick: () => runTool(t) }))} />
    );
  }

  // The sheet's panel and aside, given what every panel may take (see SheetPanelProps).
  const Panel = spec?.Panel as ComponentType<SheetPanelProps> | undefined;
  const Aside = spec?.Aside as ComponentType<Pick<SheetPanelProps, 'item'>> | undefined;
  const action = spec?.action as ((item: Clip) => SheetAction) | undefined;
  const openSheet = spec ? (
    <Sheet key={sheet} title={spec.title} Icon={spec.Icon} onClose={closeSheet} className="vt-sheet"
      aside={Aside && (activeItem || spec.global) ? <Aside item={activeItem} /> : undefined}
      action={action && activeItem ? action(activeItem) : undefined}>
      {spec.tiles && activeItem
        ? <ToolTiles tools={VIDEO_TILES[spec.tiles].ids.map((id) => allTools.find((t) => t.id === id)).filter((t): t is DeckTool => Boolean(t))
          .map((t) => ({ ...t, onClick: () => { t.onClick(); cameFrom(sheet); } }))} />
        : spec.sources
        ? <SourcesPanel sources={spec.sources} onPick={pickSource} />
        : Panel && <Panel item={activeItem} onMore={() => { setSheet(null); onAdd('sounds'); }} onOpen={setSheet} onClose={closeSheet} />}
    </Sheet>
  ) : null;

  return (
    <div className="vt-rail-wrap" ref={wrapRef} style={floats && rest ? { height: rest.height } : undefined}>
      <div className={`vt-bottom${floats ? ' has-sheet' : spec ? ' has-short-sheet' : ''}`}
        style={floats && rest ? { minHeight: rest.height, maxHeight: Math.max(rest.room, Math.min(420, window.innerHeight * 0.6)) } : undefined}>
        {/* A setting's sheet takes the bar's place; the bar comes back when it closes. */}
        {openSheet || bar}
      </div>
    </div>
  );
}
