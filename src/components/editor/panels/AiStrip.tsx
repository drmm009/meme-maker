import { useState } from 'react';
import type { ReactNode } from 'react';
import { Captions, LayoutTemplate, Palette, Sparkles, Type } from 'lucide-react';
import { ToolDock } from '../../ui';
import type { DockItem } from '../../ui';
import TextRow from '../tools/TextRow';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { useMemeEditorStore } from '../store/useMemeEditorStore';
import { AiCaptionLooks, AiCaptionPicks } from './AiCaptionSheets';
import { useAiCaptions } from './useAiCaptions';
import { useSelection } from './selection';
import type { EditorActions } from './selection';
import './aiMemeStudio.css';

type Row = 'captions' | 'style' | 'text';
const TOOLS: DockItem[] = [
  { id: 'captions', label: 'Captions', title: 'The captions the AI wrote', Icon: Captions },
  { id: 'style', label: 'Style', title: 'How the caption looks', Icon: Palette },
  { id: 'text', label: 'Text', title: 'Add text or a speech bubble', Icon: Type },
  { id: 'memeStyle', label: 'Meme Style', title: 'Caption, Polaroid, Classic, bars and more', Icon: LayoutTemplate },
  { id: 'effects', label: 'Effects', title: 'Photo effects and filters', Icon: Sparkles },
];
const ROWS = new Set(['captions', 'style', 'text']);
// The sheet the other buttons open.
const SHEET: Record<string, string> = { effects: 'filters', memeStyle: 'memeStyle' };

// The AI Meme maker's tools on its editing page, once its meme is made (before that its page, AiMemeStudio, shows), as
// Sticker Studio's (StickerStrip): the image editor's floating dock (ToolDock), Captions, Style and Text each showing
// a row just above it, one at a time, until another tool is picked or theirs is tapped again. Captions, open when the
// page comes up, is the four captions the AI wrote, a tap putting one on the meme, and four more (AiCaptionPicks);
// Style, the looks for the caption (AiCaptionLooks); Text, Add Text, Bubble and ready-made looks (tools/TextRow). Meme Style opens the image editor's
// Meme style sheet (MemeStyleSheet: the caption laid out with the picture) and Effects the photo filters. The captions
// written (useAiCaptions) are kept here, so they stay while the rows come and go. With a caption selected its tools
// (LayerToolbar, as `tools`) take the row's place. Export is in the header (MemeEditor).
export default function AiStrip({ actions, tools }: { actions: EditorActions; tools?: ReactNode }) {
  const sheet = useEditorUiStore((s) => s.sheet);
  const openSheet = useEditorUiStore((s) => s.openSheet);
  const closeSheet = useEditorUiStore((s) => s.closeSheet);
  const setActiveLayerId = useMemeEditorStore((s) => s.setActiveLayerId);
  const { kind } = useSelection();
  const ai = useAiCaptions(actions);
  const [open, setOpen] = useState<Row | null>('captions');

  const onSelect = (id: string) => {
    if (ROWS.has(id)) {
      // It shows its row (or hides it); a sheet that was open, or a selected caption's tools, make way.
      setOpen(open === id && !sheet && !kind ? null : (id as Row));
      if (sheet) closeSheet();
      if (kind) setActiveLayerId(null);
      return;
    }
    setOpen(null);
    if (sheet === SHEET[id]) {
      closeSheet();
      return;
    }
    setActiveLayerId(null);
    openSheet(SHEET[id]);
  };
  // (With a text selected its tools show: Text is lit, whichever row was open.)
  const active = sheet === 'bubble' || (tools && !sheet) ? 'text' : sheet ? Object.keys(SHEET).find((id) => SHEET[id] === sheet) ?? null : open;

  const row = tools ?? (sheet ? null
    : open === 'captions' ? <div className="maker-row"><AiCaptionPicks ai={ai} /></div>
    : open === 'style' ? <div className="maker-row maker-row--looks"><AiCaptionLooks ai={ai} /></div>
    : open === 'text' ? (
      <div className="maker-row maker-row--text">
        <TextRow actions={actions} />
      </div>
    ) : null);
  return (
    <>
      {row}
      <ToolDock ariaLabel="AI meme tools" items={TOOLS} active={active} onSelect={onSelect} />
    </>
  );
}
