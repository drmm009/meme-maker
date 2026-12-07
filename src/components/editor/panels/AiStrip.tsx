import { useState } from 'react';
import type { ReactNode } from 'react';
import { Captions, LayoutTemplate, Palette, Plus, Sparkles, Type } from 'lucide-react';
import { BubbleIcon } from './editorIcons';
import { ToolDock, ToolStrip } from '../../ui';
import type { DockItem, StripItem } from '../../ui';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { useMemeEditorStore } from '../store/useMemeEditorStore';
import { AiCaptionCardSheet, AiCaptionStyleSheet } from './AiCaptionSheets';
import { useAiCaptions } from './useAiCaptions';
import type { EditorActions } from './selection';
import './aiMemeStudio.css';

// The Text tool's own row, as Sticker Studio's (StickerStrip) and the image editor's Text tab.
const TEXT_TOOLS: StripItem[] = [
  { id: 'add', label: 'Add Text', title: 'Add Text Caption', Icon: Plus },
  { id: 'bubble', label: 'Bubble', title: 'Add Chat & Speech Bubble', Icon: BubbleIcon },
];

// The AI Meme maker's tools on its editing page, once its meme is made (before that its page,
// AiMemeStudio, shows), as Sticker Studio's (StickerStrip): the image editor's floating dock
// (ToolDock) with Text (a row of Add Text and Bubble floating above the dock, as Sticker Studio's;
// open when the page comes up), Style (a sheet of looks for the AI caption), Meme Style (the image editor's
// Meme style sheet, MemeStyleSheet: the caption laid out with the picture), Effects (the photo filters) and
// Caption: a sheet with the caption card (AiCaptionSheets), which of the AI captions is on the meme with the caption
// itself, and arrows to step back and on through them (on past the last asks for four more). The
// sheet is drawn here, not by EditorPanels, so the captions written (useAiCaptions) stay when it closes. With the
// caption selected its tools (LayerToolbar, as `tools`) float above the dock. Export is in the header
// (MemeEditor).
export default function AiStrip({ actions, tools }: { actions: EditorActions; tools?: ReactNode }) {
  const sheet: string | null = useEditorUiStore((s: { sheet: string | null }) => s.sheet);
  const openSheet = useEditorUiStore((s: { openSheet: (sheet: string) => void }) => s.openSheet);
  const closeSheet = useEditorUiStore((s: { closeSheet: () => void }) => s.closeSheet);
  const setActiveLayerId = useMemeEditorStore((s: { setActiveLayerId: (id: string | null) => void }) => s.setActiveLayerId);
  const ai = useAiCaptions(actions);
  // Text's row floating above the dock, open to start.
  const [textOpen, setTextOpen] = useState(true);

  const items: DockItem[] = [
    { id: 'captions', label: 'Caption', title: 'Step through the AI captions', Icon: Captions },
    { id: 'style', label: 'Style', title: 'How the caption looks', Icon: Palette },
    { id: 'text', label: 'Text', title: 'Add text or a speech bubble', Icon: Type },
    { id: 'memeStyle', label: 'Meme Style', title: 'Caption, Polaroid, Classic, bars and more', Icon: LayoutTemplate },
    { id: 'effects', label: 'Effects', title: 'Photo effects and filters', Icon: Sparkles },
  ];

  // The sheet each button opens; tapping it again closes it.
  const SHEET: Record<string, string> = { style: 'aiCaptionStyle', effects: 'filters', memeStyle: 'memeStyle', captions: 'aiCaptionCard' };
  const onSelect = (id: string) => {
    if (id === 'text') {
      // Its row shows (or hides); a sheet that was open makes way.
      if (sheet) closeSheet();
      setTextOpen(!textOpen || Boolean(sheet));
      return;
    }
    setTextOpen(false);
    if (sheet === SHEET[id]) {
      closeSheet();
      return;
    }
    setActiveLayerId(null);
    openSheet(SHEET[id]);
  };
  const active = sheet === 'bubble' ? 'text' : sheet ? Object.keys(SHEET).find((id) => SHEET[id] === sheet) ?? null : textOpen ? 'text' : null;
  const onText = (id: string) => {
    if (id === 'add') actions.handleAddCaption();
    else if (id === 'bubble') openSheet('bubble');
  };

  return (
    <>
      {tools ?? (!sheet && textOpen ? (
        <div className="ie-ai-float ie-ai-text-tools">
          <ToolStrip ariaLabel="Text tools" layout="stacked" items={TEXT_TOOLS} onSelect={onText} />
        </div>
      ) : null)}
      <ToolDock ariaLabel="AI meme tools" items={items} active={active} onSelect={onSelect} />
      {sheet === 'aiCaptionStyle' && <AiCaptionStyleSheet ai={ai} onClose={closeSheet} />}
      {sheet === 'aiCaptionCard' && <AiCaptionCardSheet ai={ai} onClose={closeSheet} />}
    </>
  );
}
