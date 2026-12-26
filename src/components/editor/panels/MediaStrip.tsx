import { ImagePlus } from 'lucide-react';
import { ToolStrip } from '../../ui';
import type { StripItem } from '../../ui';
import { StripPick } from '../../ui/ToolStrip';
import { GRAPHIC_STICKERS } from '../../../data/memeStickers';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { EmojiArt, StickerArt, TemplatesArt } from '../tools/toolArt';
import { filterTemplates } from './mediaPickers';
import type { EditorActions } from './selection';

// The stickers most memes want, to add at one tap, with names short enough for the row.
const QUICK: [id: string, label: string][] = [
  ['thug_shades', 'Shades'], ['laser_eyes_red', 'Lasers'], ['doge_dog', 'Doge'], ['pepe_smug', 'Pepe'], ['pepe_sad', 'Sad Pepe'], ['king_crown', 'Crown'],
  ['clown_wig_nose', 'Clown'], ['troll_face', 'Troll'], ['mlg_hitmarker', 'Hit'], ['scumbag_hat', 'Cap'], ['devil_horns', 'Horns'], ['santa_hat', 'Santa'],
];
const STICKERS = QUICK.flatMap(([id, label]) => GRAPHIC_STICKERS.filter((s) => s.id === id).map((sticker) => ({ sticker, label })));

// The Media tab's strip: add a photo or video (file picker), an image from the templates, a meme
// sticker, an animated sticker or GIF from Giphy (it plays on the meme), or an emoji. All but Photo open a picker sheet
// under the strip, like the Draw tools; after them, the stickers most memes want, at one tap. A selected image or
// sticker is adjusted from its floating toolbar (its More / Size opens the Media sheet under this strip).
export default function MediaStrip({ actions }: { actions: EditorActions }) {
  const sheet = useEditorUiStore((s) => s.sheet);
  const openSheet = useEditorUiStore((s) => s.openSheet);
  const closeSheet = useEditorUiStore((s) => s.closeSheet);
  const templates = useEditorUiStore((s) => s.openSourceTemplates);
  const pictures = filterTemplates(templates, '', 'all', []).filter((t) => t.category !== 'social').flatMap((t) => t.previewUrl || t.imageUrl || []).slice(0, 2);

  const items: StripItem[] = [
    { id: 'photo', label: 'Photo', title: 'Upload Image or Video', Icon: ImagePlus, accept: 'image/*,video/*', onFile: actions.handleFileUploadImageLayer },
    { id: 'templates', label: 'Templates', title: 'Add Image from Templates', icon: <TemplatesArt pictures={pictures} /> },
    { id: 'stickers', label: 'Stickers', title: 'Add stickers, animated stickers or GIFs', icon: <StickerArt src={STICKERS[2].sticker.url} /> },
    { id: 'emoji', label: 'Emoji', title: 'Add Emojis', icon: <EmojiArt /> },
  ];

  // Each tool's sheet; tapping the open one again closes it.
  const onSelect = (id: string) => {
    if (sheet === id) closeSheet();
    else openSheet(id);
  };
  const active = items.find((i) => i.id === sheet)?.id ?? null;

  return (
    <ToolStrip ariaLabel="Media tools" layout="stacked" items={items} active={active} onSelect={onSelect}>
      {STICKERS.map(({ sticker, label }) => (
        <StripPick key={sticker.id} label={label} title={`Add ${sticker.name}`} onPick={() => actions.handleAddGraphicSticker(sticker)}><StickerArt src={sticker.url} /></StripPick>
      ))}
    </ToolStrip>
  );
}
