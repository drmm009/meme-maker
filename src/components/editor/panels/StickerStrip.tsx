import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Scissors, Crop, Type, Sparkles, Palette, RotateCcw } from 'lucide-react';
import { Sheet, Tile, TileGrid, ToolDock } from '../../ui';
import type { DockItem } from '../../ui';
import TextRow from '../tools/TextRow';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { useMemeEditorStore } from '../store/useMemeEditorStore';
import { STICKER_STYLES, stickerStyleOf } from '../stickerMaker';
import { useSelection } from './selection';
import type { EditorActions } from './selection';

const TOOLS: DockItem[] = [
  { id: 'diecut', label: 'Die-cut', title: 'Die-cut border settings', Icon: Scissors },
  { id: 'style', label: 'Style', title: 'Outline style', Icon: Palette },
  { id: 'text', label: 'Text', title: 'Add text to the sticker', Icon: Type },
  { id: 'crop', label: 'Crop', title: 'Crop or turn the picture', Icon: Crop },
  { id: 'effects', label: 'Effects', title: 'Photo effects and filters', Icon: Sparkles },
];

// The sheet each tool opens (Style and Text show a row instead). Crop's sheet crops on the board (StickerCropSheet).
const SHEET_OF: Record<string, string> = { diecut: 'diecut', crop: 'stickerCrop', effects: 'filters' };
const TOOL_SHEETS = new Set(Object.values(SHEET_OF));

// The photo the tools work on: the cut-out one, or else the first.
const usePhoto = () => {
  const imageLayers = useMemeEditorStore((s) => s.imageLayers);
  return imageLayers.find((l) => Boolean(l.originalUrl)) || imageLayers[0];
};

// The Stickers maker's tools on its editing screen, once the sticker is made (before that its page,
// StickerStudio, shows): Die-cut, Style, Text (in the middle), Crop and Effects in the image editor's
// main dock (ToolDock, `ui-dock`), the open one lit. Style and Text show a row just above the dock, one
// at a time, until another tool is picked or theirs is tapped again: Style's, open when the screen comes
// up, is the sticker in each outline, a tap restyling it; Text's is Add Text (a caption), Bubble (the
// bubble sheet) and text in ready-made looks (tools/TextRow). Die-cut and Effects open their sheets on the photo; Crop acts at once. Export is in the
// header (MemeEditor). With a text layer selected its tools (LayerToolbar, as `tools`) take the row's
// place, and selecting it closes a tool's sheet that was open.
export default function StickerStrip({ actions, tools }: { actions: EditorActions; tools?: ReactNode }) {
  const sheet = useEditorUiStore((s) => s.sheet);
  const openSheet = useEditorUiStore((s) => s.openSheet);
  const closeSheet = useEditorUiStore((s) => s.closeSheet);
  const setActiveLayerId = useMemeEditorStore((s) => s.setActiveLayerId);
  const photo = usePhoto();
  const { id: selectedId, kind } = useSelection();
  const style = stickerStyleOf(photo);
  const [open, setOpen] = useState<'style' | 'text' | null>('style');

  // Selecting a text layer puts its tools above the dock: a tool's sheet that was open makes way.
  useEffect(() => {
    if (kind !== 'caption' || !sheet || !TOOL_SHEETS.has(sheet)) return;
    closeSheet();
    // Only on a new selection, not when a sheet opens with the text still selected.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, kind]);

  // A sheet button opens its sheet on the photo, or closes it when it is open.
  const toggle = (name: string) => {
    if (sheet === name) closeSheet();
    else {
      if (photo) setActiveLayerId(photo.id);
      openSheet(name);
    }
  };

  const onSelect = (id: string) => {
    if (id === 'style' || id === 'text') {
      // It shows its row (or hides it); a sheet that was open, or a selected text's tools, make way.
      setOpen(open === id && !sheet && !tools ? null : id);
      if (sheet) closeSheet();
      if (tools) setActiveLayerId(null);
      return;
    }
    setOpen(null);
    if (SHEET_OF[id]) toggle(SHEET_OF[id]);
  };

  // (With a text selected its tools show: Text is lit, whichever row was open.)
  const active = sheet === 'bubble' || (tools && !sheet) ? 'text' : TOOLS.find((t) => SHEET_OF[t.id] && SHEET_OF[t.id] === sheet)?.id ?? open;
  // A selected text's tools take the row's place; with a sheet open (Bubble's too) the row waits.
  const row = tools ?? (sheet ? null : open === 'text' ? (
    <div className="maker-row maker-row--text">
      <TextRow actions={actions} />
    </div>
  ) : open === 'style' ? (
    <div className="maker-row maker-row--styles" role="radiogroup" aria-label="Sticker style">
      {STICKER_STYLES.map((s) => (
        <button key={s.id} type="button" role="radio" aria-checked={style === s.id} className={`stk-style${style === s.id ? ' is-on' : ''}`} onClick={() => actions.handleStickerStyle(s.id)}>
          <span className="stk-style-pic" aria-hidden="true"><img className={`ie-stk-look--${s.id}`} src={photo?.url || ''} alt="" draggable={false} /></span>
          {s.label}
        </button>
      ))}
    </div>
  ) : null);
  return (
    <>
      {row}
      <ToolDock ariaLabel="Sticker tools" items={TOOLS} active={active} onSelect={onSelect} />
    </>
  );
}

// On a desktop, the inspector's Style section (desktop/Inspector.tsx), in the Filters sheet's design
// (FiltersSheet: its header, Reset, and the grid of photo tiles, panels.css .ie-filter-*): each outline
// style as the cut-out sticker on the see-through checkerboard in that outline, its name under it, the
// picked one lit. A pick restyles the cut-out; Reset goes back to Classic.
export function StickerStyleSheet({ actions, onClose }: { actions: EditorActions; onClose: () => void }) {
  const photo = usePhoto();
  const style = stickerStyleOf(photo);
  // The cut-out itself, so each tile shows the sticker's own shape in that outline.
  const src = photo?.url || photo?.originalUrl || '';
  return (
    <Sheet
      Icon={Palette}
      className="ie-filters-sheet ie-tool-sheet ie-stk-style-sheet"
      title="Style"
      onClose={onClose}
      action={{ label: 'Reset', Icon: RotateCcw, variant: 'plain', disabled: style === 'classic', onClick: () => actions.handleStickerStyle('classic') }}
    >
      <div className="ie-filter-grid" role="group" aria-label="Sticker style">
        <TileGrid>
          {STICKER_STYLES.map((s) => (
            <Tile
              key={s.id}
              className="ie-filter-tile"
              label={s.label}
              active={style === s.id}
              onClick={() => actions.handleStickerStyle(s.id)}
              icon={(
                <span className="ie-filter-thumb ie-stk-style-thumb">
                  <img className={`ie-stk-look--${s.id}`} src={src} alt="" draggable={false} />
                </span>
              )}
            />
          ))}
        </TileGrid>
      </div>
    </Sheet>
  );
}
