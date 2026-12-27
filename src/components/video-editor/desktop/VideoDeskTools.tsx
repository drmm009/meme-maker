import { useMemo } from 'react';
import type { ChangeEvent, ReactNode } from 'react';
import { Captions, Clapperboard, FolderPlus, LayoutTemplate, Mic, Music, Plus, Smile, Sticker, Type, Upload } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { SheetSectionContext } from '../../ui/sectionContext';
import CaptionsPanel from '../CaptionsPanel';
import MediaLibrary from '../MediaLibrary';
import { addPicked } from '../mediaFile';
import VideoLinkPanel from '../VideoLinkPanel';
import VideoMemeStylePanel from '../VideoMemeStylePanel';
import VoicePanel from '../VoicePanel';
import type { LibraryKind } from '../libraryKinds';
import VideoSection from './VideoSection';
import { setVideoTool, useVideoDesk } from './videoDesk';
import type { VideoTool } from './videoDesk';

const TOOLS: { id: VideoTool; label: string; title: string; Icon: LucideIcon }[] = [
  { id: 'media', label: 'Media', title: 'Add your own videos, photos and sounds', Icon: FolderPlus },
  { id: 'clips', label: 'Clips', title: 'Add a meme clip', Icon: Clapperboard },
  { id: 'templates', label: 'Templates', title: 'Add a meme picture', Icon: LayoutTemplate },
  { id: 'text', label: 'Text', title: 'Add text and meme styles', Icon: Type },
  { id: 'stickers', label: 'Stickers', title: 'Stickers and GIFs', Icon: Sticker },
  { id: 'emoji', label: 'Emoji', title: 'Add an emoji', Icon: Smile },
  { id: 'sounds', label: 'Sounds', title: 'Add a meme sound', Icon: Music },
  { id: 'voice', label: 'Voice', title: 'Record a voiceover', Icon: Mic },
  { id: 'captions', label: 'Subtitles', title: 'Subtitles from the speech', Icon: Captions },
];

// The other panels are a library with its own heading.
const TITLES: Partial<Record<VideoTool, string>> = { media: 'Media', text: 'Text', voice: 'Voiceover', captions: 'Subtitles' };

const noop = () => {};

function Library({ kind }: { kind: LibraryKind }) {
  const section = useMemo(() => ({ id: kind, open: true }), [kind]);
  return <SheetSectionContext.Provider value={section}><MediaLibrary kind={kind} onClose={noop} all /></SheetSectionContext.Provider>;
}

function MediaPanel() {
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    addPicked([...(e.target.files ?? [])]);
    e.target.value = '';
  };
  return (
    <>
      <div className="de-panel-lead">
        <label className="de-drop">
          <Upload size={20} strokeWidth={2} aria-hidden="true" />
          <span className="de-drop-title">Add videos, photos or sounds</span>
          <span className="de-drop-hint">Or drop them anywhere on the editor</span>
          <input type="file" accept="video/*,image/*,audio/*" multiple aria-label="Add videos, photos or sounds" onChange={pick} />
        </label>
      </div>
      <VideoSection id="v-link" title="From a link" fixed><VideoLinkPanel quiet /></VideoSection>
    </>
  );
}

function panelFor(tool: VideoTool, onAddText: () => void): ReactNode {
  switch (tool) {
    case 'media': return <MediaPanel />;
    case 'text':
      return (
        <>
          <div className="de-panel-lead">
            <button type="button" className="de-wide-btn" onClick={onAddText}><Plus size={17} strokeWidth={2.4} aria-hidden="true" />Add text</button>
          </div>
          <VideoSection id="v-meme-style" title="Meme style" fixed><VideoMemeStylePanel /></VideoSection>
        </>
      );
    case 'voice': return <VideoSection id="v-voice" title="Voiceover" hideTitle fixed><VoicePanel /></VideoSection>;
    case 'captions': return <VideoSection id="v-captions" title="Subtitles" hideTitle fixed><CaptionsPanel /></VideoSection>;
    default: return <Library kind={tool} />;
  }
}

// The left of the desktop video editor, as the image editor's (editor/desktop/DeskTools): a rail of things to add,
// and the open one's panel beside it. Clicking the open tool shuts the panel, so the video gets its room.
export default function VideoDeskTools({ onAddText }: { onAddText: () => void }) {
  const tool = useVideoDesk((s) => s.tool);
  const heading = tool && TITLES[tool];
  return (
    <>
      <nav className="de-rail vtd-rail" aria-label="Add to the video">
        <div className="de-rail-tools">
          {TOOLS.map(({ id, label, title, Icon }) => (
            <button key={id} type="button" className={`de-rail-btn${tool === id ? ' is-on' : ''}`} aria-expanded={tool === id} title={title} onClick={() => setVideoTool(tool === id ? null : id)}>
              <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </nav>
      {tool && (
        <div className={`de-panel vtd-panel ie-panels--sheet${heading ? '' : ' de-panel--library'}`}>
          {heading && <h2 className="de-panel-title">{heading}</h2>}
          <div className="de-panel-body" key={tool}>{panelFor(tool, onAddText)}</div>
        </div>
      )}
    </>
  );
}
