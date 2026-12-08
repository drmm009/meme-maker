import type { ReactNode } from 'react';
import { Plus, ScanFace, Upload } from 'lucide-react';
import useEscape from '../../useEscape';
import { useMemeEditorStore } from '../store/useMemeEditorStore';
import { useEditorUiStore } from '../store/useEditorUiStore';
import type { EditorMode } from '../editorModes';
import type { MemeImageLayer } from '../../../model/memeDocument';
import AiCaptionSheet from '../panels/AiCaptionSheet';
import BackgroundSheet from '../panels/BackgroundSheet';
import BubbleSheet from '../panels/BubbleSheet';
import DrawSheet from '../panels/DrawSheet';
import EmojiSheet from '../panels/EmojiSheet';
import LinkSheet from '../panels/LinkSheet';
import MemeStyleSheet from '../panels/MemeStyleSheet';
import SocialCardSheet from '../panels/SocialCardSheet';
import StickersSheet from '../panels/StickersSheet';
import TemplatesSheet from '../panels/TemplatesSheet';
import LibrarySheet from '../library/LibrarySheet';
import { CENSOR_TOOL, DRAW_TOOLS } from '../panels/drawTools';
import { useSelection } from '../panels/selection';
import type { EditorActions } from '../panels/selection';
import DeskSection from './DeskSection';
import { deskToolsOf, HISTORY_TOOL } from './toolList';
import type { DeskTool, DeskToolItem } from './toolList';
import { FACE_SWAP } from '../../../utils/features';

interface UiState {
  mode: EditorMode;
  deskTool: DeskTool | null;
  drawTool: string | null;
  setDeskTool: (tool: DeskTool | null) => void;
  showDockTab: (tab: string) => void;
  pickDrawTool: (tool: string) => void;
  closeSheet: () => void;
}

interface PanelProps { actions: EditorActions; onClose: () => void }

// The other panels are a library with its own heading.
const PANEL_TITLES: Partial<Record<DeskTool, string>> = { text: 'Text', photos: 'Photos', draw: 'Draw', ai: 'AI' };

function TextPanel({ actions, onClose }: PanelProps) {
  // A sticker has no picture to lay a caption round, and takes no card.
  const isSticker = useEditorUiStore((s: UiState) => s.mode) === 'sticker';
  return (
    <>
      <div className="de-panel-lead">
        <button type="button" className="de-wide-btn" onClick={() => actions.handleAddCaption()}>
          <Plus size={17} strokeWidth={2.4} aria-hidden="true" />Add text
        </button>
      </div>
      {!isSticker && <DeskSection id="meme-style"><MemeStyleSheet actions={actions} onClose={onClose} /></DeskSection>}
      {!isSticker && <DeskSection id="social-cards"><SocialCardSheet actions={actions} onClose={onClose} /></DeskSection>}
      <DeskSection id="add-bubble"><BubbleSheet actions={actions} onClose={onClose} /></DeskSection>
    </>
  );
}

function PhotosPanel({ actions, onClose }: PanelProps) {
  const images: MemeImageLayer[] = useMemeEditorStore((s: { imageLayers: MemeImageLayer[] }) => s.imageLayers);
  const activeLayerId: string | null = useMemeEditorStore((s: { activeLayerId: string | null }) => s.activeLayerId);
  const setActiveLayerId = useMemeEditorStore((s: { setActiveLayerId: (id: string) => void }) => s.setActiveLayerId);
  return (
    <>
      <div className="de-panel-lead">
        <label className="de-drop">
          <Upload size={20} strokeWidth={2} aria-hidden="true" />
          <span className="de-drop-title">Add a photo or video</span>
          <span className="de-drop-hint">Or drop it on the meme, or paste it</span>
          <input type="file" accept="image/*,video/*" aria-label="Add a photo or video" onChange={actions.handleFileUploadImageLayer} />
        </label>
      </div>
      <div className="de-block">
        <h3 className="de-subtitle">From a link</h3>
        <DeskSection id="link" fixed><LinkSheet actions={actions} onClose={onClose} /></DeskSection>
      </div>
      {images.length > 0 && (
        <div className="de-block">
          <h3 className="de-subtitle">On the meme</h3>
          <ul className="de-thumbs" aria-label="Photos on the meme">
            {images.map((l, i) => (
              <li key={l.id}>
                <button
                  type="button"
                  className={`de-thumb${l.id === activeLayerId ? ' is-on' : ''}`}
                  aria-pressed={l.id === activeLayerId}
                  aria-label={`Select ${l.layerName?.trim() || `image ${i + 1}`}`}
                  onClick={() => setActiveLayerId(l.id)}
                >
                  <img src={l.url} alt="" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function DrawPanel({ actions, onClose }: PanelProps) {
  const drawTool: string | null = useEditorUiStore((s: UiState) => s.drawTool);
  const pickDrawTool = useEditorUiStore((s: UiState) => s.pickDrawTool);
  return (
    <>
      <div className="de-panel-lead">
        <div className="de-draw-tools" role="toolbar" aria-label="Draw tools">
          {[...DRAW_TOOLS, CENSOR_TOOL].map(({ id, label, title, Icon }) => (
            <button key={id} type="button" className={`de-draw-tool${drawTool === id ? ' is-on' : ''}`} aria-pressed={drawTool === id} title={title} onClick={() => pickDrawTool(id)}>
              {Icon && <Icon size={19} strokeWidth={1.9} />}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>
      {drawTool ? (
        <DeskSection id="draw" fixed><DrawSheet actions={actions} onClose={onClose} /></DeskSection>
      ) : (
        <p className="de-note de-note--panel">Pick a tool, then draw on the meme. Esc puts it down.</p>
      )}
    </>
  );
}

function AiPanel({ actions, onClose }: PanelProps) {
  const { image } = useSelection();
  return (
    <>
      <DeskSection id="ai-caption" fixed><AiCaptionSheet actions={actions} onClose={onClose} /></DeskSection>
      {FACE_SWAP && <div className="de-block">
        <h3 className="de-subtitle">Face swap</h3>
        <p className="de-note">Put your face, or a friend’s, on the {image ? 'selected photo' : 'meme'}.</p>
        <button type="button" className="de-wide-btn" onClick={() => (image ? actions.handleStartMorphFace(image) : actions.setShowFaceMorphModal(true))}>
          <ScanFace size={17} strokeWidth={2.1} aria-hidden="true" />Choose a face
        </button>
      </div>}
      <DeskSection id="ai-background" fixed><BackgroundSheet actions={actions} onClose={onClose} /></DeskSection>
    </>
  );
}

function panelFor(tool: DeskTool, props: PanelProps): ReactNode {
  switch (tool) {
    case 'text': return <TextPanel {...props} />;
    case 'photos': return <PhotosPanel {...props} />;
    case 'draw': return <DrawPanel {...props} />;
    case 'ai': return <AiPanel {...props} />;
    case 'templates': return <DeskSection id="templates" fixed><TemplatesSheet {...props} className="" /></DeskSection>;
    case 'stickers': return <DeskSection id="stickers" fixed><StickersSheet {...props} /></DeskSection>;
    case 'emoji': return <DeskSection id="emoji" fixed><EmojiSheet {...props} /></DeskSection>;
    case 'history': return <DeskSection id="history" fixed><LibrarySheet {...props} /></DeskSection>;
  }
}

// The left of the desktop editor: a rail of things to add, and the open one's panel beside it. Clicking the open
// tool shuts the panel, so the meme gets its room. The libraries (Templates, Stickers, Emoji) stay open after a
// pick, to add more. Draw starts with the brush; leaving it, or Escape, puts the tool down.
export default function DeskTools({ actions }: { actions: EditorActions }) {
  const mode: EditorMode = useEditorUiStore((s: UiState) => s.mode);
  const tool: DeskTool | null = useEditorUiStore((s: UiState) => s.deskTool);
  const drawTool: string | null = useEditorUiStore((s: UiState) => s.drawTool);
  const setDeskTool = useEditorUiStore((s: UiState) => s.setDeskTool);
  const showDockTab = useEditorUiStore((s: UiState) => s.showDockTab);
  const pickDrawTool = useEditorUiStore((s: UiState) => s.pickDrawTool);
  const closeSheet = useEditorUiStore((s: UiState) => s.closeSheet);
  const setActiveLayerId = useMemeEditorStore((s: { setActiveLayerId: (id: string | null) => void }) => s.setActiveLayerId);

  // showDockTab puts a draw tool down and forgets a start card's panel.
  const stopDrawing = () => showDockTab('text');
  useEscape(Boolean(drawTool), stopDrawing, { yieldToModals: true });

  const choose = (id: DeskTool) => {
    stopDrawing();
    if (tool === id) {
      setDeskTool(null);
      return;
    }
    setDeskTool(id);
    if (id === 'draw') {
      setActiveLayerId(null);
      pickDrawTool('brush');
    }
  };

  const item = ({ id, label, title, Icon }: DeskToolItem) => (
    <button key={id} type="button" className={`de-rail-btn${tool === id ? ' is-on' : ''}`} aria-expanded={tool === id} title={title} onClick={() => choose(id)}>
      <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
  const heading = tool && PANEL_TITLES[tool];

  return (
    <div className="de-tools">
      <nav className="de-rail" aria-label="Editor tools">
        <div className="de-rail-tools">{deskToolsOf(mode).map(item)}</div>
        {mode !== 'sticker' && item(HISTORY_TOOL)}
      </nav>
      {tool && (
        <div className={`de-panel ie-panels--sheet${heading ? '' : ' de-panel--library'}`}>
          {heading && <h2 className="de-panel-title">{heading}</h2>}
          <div className="de-panel-body" key={tool}>{panelFor(tool, { actions, onClose: closeSheet })}</div>
        </div>
      )}
    </div>
  );
}
