import { ToolStrip } from '../../ui';
import type { StripItem } from '../../ui';
import { StripPick } from '../../ui/ToolStrip';
import type { EditorActions } from '../panels/selection';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { useMemePicture } from './memePicture';
import { TEXT_LOOKS } from './textLooks';
import { AddTextArt, BubbleArt, LookArt, SocialArt } from './toolArt';

/** The Text tools' row, in every phone editor with them (the full editor's Text tab, a made sticker's and an AI meme's):
    Add Text, in the look of the last text on the meme; Bubble, which opens the bubble styles (BubbleSheet); Social Card
    where there is room for one (`social`: SocialCardSheet); then text in a ready-made look, at one tap. */
export default function TextRow({ actions, social = false }: { actions: EditorActions; social?: boolean }) {
  const sheet = useEditorUiStore((s) => s.sheet);
  const openSheet = useEditorUiStore((s) => s.openSheet);
  const closeSheet = useEditorUiStore((s) => s.closeSheet);
  const picture = useMemePicture();
  const items: StripItem[] = [
    { id: 'add', label: 'Add Text', title: 'Add Text Caption', icon: <AddTextArt /> },
    { id: 'bubble', label: 'Bubble', title: 'Add Chat & Speech Bubble', icon: <BubbleArt />, active: sheet === 'bubble' },
    ...(social ? [{ id: 'socialCard', label: 'Social Card', title: 'Fake Tweet, Instagram or WhatsApp card', icon: <SocialArt />, active: sheet === 'socialCard' }] : []),
  ];
  // (Bubble only opens its styles: a bubble is added when one is picked.)
  const onSelect = (id: string) => {
    if (id === 'add') actions.handleAddCaption();
    else if (sheet === id) closeSheet();
    else openSheet(id);
  };
  return (
    <ToolStrip ariaLabel="Text tools" layout="stacked" items={items} onSelect={onSelect}>
      {TEXT_LOOKS.map((l) => (
        <StripPick key={l.id} label={l.label} title={`Add text: ${l.label}`} onPick={() => actions.handleAddCaption(l.look)}><LookArt look={l} picture={picture} /></StripPick>
      ))}
    </ToolStrip>
  );
}
