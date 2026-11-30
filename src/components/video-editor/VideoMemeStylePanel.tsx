import { Section, SwatchRow } from '../ui';
import { StylePreview } from '../editor/panels/MemeStyleSheet';
import { FRAME_COLORS, STYLE_PLACEHOLDER, styleDef } from '../editor/memeStyles';
import type { MemeStyleDef } from '../editor/memeStyles';
import { useEditorStore } from '../../store/useVideoEditorStore';
import { applyVideoMemeStyle, VIDEO_MEME_STYLES, videoStyleTextIndex, STAGE_W } from '../../utils/videoMemeStyles';
import type { VideoMemeStyleId } from '../../utils/videoMemeStyles';
import { textBoxSize } from '../../utils/videoPanels';
import type { VideoBand } from '../../utils/videoBands';
import type { VideoFrame } from '../../utils/videoFrame';

type Clip = { id: string; type: string; text?: string; memeStyle?: string; thumbnailUrl?: string; url?: string } & Record<string, unknown>;
interface Store {
  items: Clip[];
  videoHeader: VideoBand;
  videoFooter: VideoBand;
  canvasAspectRatio: number;
  setVideoHeader: (b: VideoBand) => void;
  setVideoFooter: (b: VideoBand) => void;
  setVideoFrame: (f: VideoFrame | null) => void;
  updateItem: (id: string, patch: Record<string, unknown>) => void;
  addItem: (item: Record<string, unknown>) => void;
}

// Lays the video out in a style (utils/videoMemeStyles), the bars and the style's text together.
function applyVideoStyle(id: VideoMemeStyleId, color: string): void {
  const s = useEditorStore.getState() as unknown as Store;
  const out = applyVideoMemeStyle(s, id, color, (text) => textBoxSize(text as never));
  s.setVideoHeader(out.videoHeader);
  s.setVideoFooter(out.videoFooter);
  s.setVideoFrame(out.videoFrame);
  if (out.update) s.updateItem(out.update.id, out.update.patch);
  else if (out.add) s.addItem(out.add);
}

// Canvas > Meme style: the image editor's Meme style cards (MemeStyleSheet's StylePreview, drawn
// with this video's picture and caption), all seven (Caption, Polaroid, Classic, Black bars,
// Breaking news, Subtitle, Poster), then the frame or bar colours for a style that has them. A pick
// applies at once.
export default function VideoMemeStylePanel() {
  const items = useEditorStore((s: Store) => s.items);
  const header = useEditorStore((s: Store) => s.videoHeader);
  const footer = useEditorStore((s: Store) => s.videoFooter);
  const aspect = useEditorStore((s: Store) => s.canvasAspectRatio);
  const at = videoStyleTextIndex(items, STAGE_W / (aspect || 16 / 9));
  const textClip = at >= 0 ? items[at] : null;
  const words = (textClip && String(textClip.text || '').trim()) || STYLE_PLACEHOLDER;
  const current = styleDef(textClip?.memeStyle) as MemeStyleDef | null;
  const color = current?.framed ? (current.id === 'polaroid' ? footer.bgColor : header.bgColor) : FRAME_COLORS[0];
  const pictureClip = items.find((i) => (i.type === 'video' && i.thumbnailUrl) || (i.type === 'image' && i.url));
  const picture = (pictureClip?.thumbnailUrl || pictureClip?.url || null) as string | null;
  const defs = VIDEO_MEME_STYLES.map((id) => styleDef(id)).filter(Boolean) as MemeStyleDef[];

  return (
    <div className="ms-video">
      <div className="ms-styles" role="radiogroup" aria-label="Meme styles">
        {defs.map((def) => {
          const on = current?.id === def.id;
          return (
            <button key={def.id} type="button" role="radio" aria-checked={on} className={`ms-card${on ? ' is-on' : ''}`} onClick={() => applyVideoStyle(def.id as VideoMemeStyleId, def.color)}>
              <StylePreview def={def} picture={picture} words={words} color={on ? color : def.color} />
              <span className="ms-name">{def.name}</span>
            </button>
          );
        })}
      </div>
      {current?.framed && (
        <Section title={current.id === 'bars' ? 'Bar colour' : 'Frame colour'}>
          <SwatchRow colors={FRAME_COLORS} value={color} ariaLabel="Frame colour" onChange={(c: string) => applyVideoStyle(current.id as VideoMemeStyleId, c)} />
        </Section>
      )}
    </div>
  );
}
