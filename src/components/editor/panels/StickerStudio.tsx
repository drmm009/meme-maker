import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Camera, ImagePlus, LayoutTemplate, RefreshCw, Scissors, X } from 'lucide-react';
import { usePickedPhoto } from '../hooks/usePickedPhoto';
import { showNote } from '../note';
import { measureImage } from '../readImageFile';
import { STICKER_PHOTO } from '../stickerMaker';
import { useEditorUiStore, useEditorUiStoreApi } from '../store/useEditorUiStore';
import { useMemeEditorStore, useMemeEditorStoreApi } from '../store/useMemeEditorStore';
import { ANIMAL_TEMPLATES } from '../../../data/animalTemplates';
import FileInput from '../../makers/FileInput';
import MakerHeader from '../../makers/MakerHeader';
import MakerPicks from '../../makers/MakerPicks';
import MakerStart from '../../makers/MakerStart';
import TemplatesSheet from './TemplatesSheet';
import StickerStylePicker from './StickerStylePicker';
import type { EditorActions } from './selection';
import './stickerStudio.css';
import './stickerStudioPage.css';

// The photos to try it on: the animals it cuts out cleanly (utils/photoCutout.ts; the others lose an ear or keep a
// blanket).
const TRY_IDS = ['happiest-dog', 'judging-cat', 'angry-owl', 'sorry-puppy', 'five-more-minutes-cat', 'excuse-me-goat', 'done-dog', 'not-talking-cat'];
const TRY = TRY_IDS.flatMap((id) => ANIMAL_TEMPLATES.filter((t) => t.id === `animal-${id}`)).map((t) => ({ id: t.id, name: t.name, src: t.imageUrl }));

// The sticker's photo: there is one, so a new one takes the old one's place, under any text. A picture that can't be
// shown is refused.
function useSetPhoto() {
  const store = useMemeEditorStoreApi();
  const ui = useEditorUiStoreApi();
  // The last one asked for wins, however long each takes to load.
  const asked = useRef('');
  return async (url: string) => {
    asked.current = url;
    const size = await measureImage(url);
    if (asked.current !== url) return;
    if (!size) {
      showNote(ui, 'That picture couldn’t be loaded. Check your connection and try again.', true);
      return;
    }
    const s = store.getState();
    s.setImageLayers([{ id: `img-${Date.now()}`, url, rotation: 0, fitMode: 'stretch', zIndex: Math.min(0, ...s.captions.map((c) => (c.zIndex ?? 0) - 1)), ...STICKER_PHOTO }]);
    s.pushHistory();
  };
}

// The Stickers maker's Templates: the Templates browser in the makers' look (sst-templates), whose pick becomes
// the sticker's photo.
export function StickerGallerySheet({ actions, onClose }: { actions: EditorActions; onClose: () => void }) {
  const setPhoto = useSetPhoto();
  return (
    <TemplatesSheet
      actions={actions}
      onClose={onClose}
      title="Pick a picture"
      className="sst-templates"
      pictures
      onPick={(t) => { if (t.imageUrl) void setPhoto(t.imageUrl); }}
    />
  );
}

// The Stickers maker's page (makers/makerPage.css; its own parts in stickerStudioPage.css). With no photo it is the
// Stickers card from Home grown large (MakerStart: the goose being cut out), all of it uploading a photo, or taking
// one dropped on it, with Camera and Templates under the button, and a row of photos to try it on. With a photo: the
// photo on the see-through checkerboard, a dashed line round it where the scissors will go, with Change and Remove;
// then the outline styles, each shown on a finished sticker; and Generate sticker, which cuts the photo out (the line
// marches round it meanwhile) and opens the editing page.
export default function StickerStudio({
  actions,
  onClose,
  onBack,
}: {
  actions: EditorActions;
  onClose?: () => void;
  onBack?: () => void;
}) {
  const imageLayers = useMemeEditorStore((s) => s.imageLayers);
  const setImageLayers = useMemeEditorStore((s) => s.setImageLayers);
  const pushHistory = useMemeEditorStore((s) => s.pushHistory);
  const openSheet = useEditorUiStore((s) => s.openSheet);
  const setStyle = useEditorUiStore((s) => s.setStickerStyle);
  const setPhoto = useSetPhoto();
  const open = usePickedPhoto();

  const busy = Boolean(actions.isRemovingBg);
  const photo = imageLayers[imageLayers.length - 1];

  // With a photo, what cuts it out is got ready while a style is being picked.
  const hasPhoto = Boolean(photo);
  useEffect(() => {
    if (hasPhoto) void import('../../../utils/photoCutout').then((m) => m.prepareCutOut());
  }, [hasPhoto]);
  // It may still have to come: said once the wait is longer than a cut-out takes.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!busy) return;
    const t = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(t);
  }, [busy]);

  const handleBack = () => {
    if (onBack) onBack();
    else if (onClose) onClose();
    else if (actions?.onBack) actions.onBack();
    else window.history.back();
  };

  const take = async (picked: ChangeEvent<HTMLInputElement> | File) => {
    const file = await open(picked);
    if (file) void setPhoto(file.url);
  };
  const tryPhoto = (id: string) => {
    const pick = TRY.find((t) => t.id === id);
    if (pick) void setPhoto(pick.src);
  };

  const remove = () => {
    setImageLayers([]);
    pushHistory();
  };

  if (!photo) {
    return (
      <section className="maker-page" data-maker="stickers" aria-label="Make a sticker">
        <MakerHeader title="Sticker Studio" status="Add a photo" onBack={handleBack} />
        <div className="maker-body">
          <MakerStart
            maker="stickers"
            title="Turn a photo into a sticker"
            hint="A pet, a face or a snack: anything with a clear outline"
            go={{ label: 'Upload a photo', Icon: ImagePlus, accept: 'image/*', onFile: (file) => void take(file) }}
          >
            <label className="maker-more-btn maker-more-btn--camera">
              <Camera size={18} strokeWidth={2.3} aria-hidden="true" />
              Camera
              <FileInput accept="image/*" capture="environment" label="Take a photo" onFile={(e) => void take(e)} />
            </label>
            <button type="button" className="maker-more-btn" onClick={() => openSheet('stickerGallery')}>
              <LayoutTemplate size={18} strokeWidth={2.3} aria-hidden="true" />
              Templates
            </button>
          </MakerStart>
          <MakerPicks title="Or try it on one of these" picks={TRY} onPick={tryPhoto} />
        </div>
      </section>
    );
  }

  return (
    <section className="maker-page maker-page--work" data-maker="stickers" aria-label="Make a sticker">
      <MakerHeader title="Sticker Studio" status="Ready to generate" onBack={handleBack} />
      <div className="maker-body">
        <div className={`maker-stage sst-stage${busy ? ' is-busy' : ''}`}>
          <div className="sst-photo">
            <img className="sst-preview" src={photo.url} alt="Your photo" />
            {/* Where the scissors will go. */}
            <svg className="sst-line" aria-hidden="true"><rect width="100%" height="100%" rx="26" /></svg>
            <span className="maker-chip maker-chip--round is-still sst-snip" aria-hidden="true"><Scissors size={20} strokeWidth={2.4} /></span>
            {busy && <span className="sst-sweep" aria-hidden="true" />}
          </div>
          {busy ? (
            <span className="maker-chip is-still sst-busy" role="status"><span className="maker-spinner" aria-hidden="true" />Cutting out your sticker…</span>
          ) : (
            <div className="sst-tools">
              <label className="maker-chip">
                <RefreshCw size={15} strokeWidth={2.6} aria-hidden="true" />
                Change
                <FileInput accept="image/*" label="Change the photo" onFile={(e) => void take(e)} />
              </label>
              <button type="button" className="maker-chip maker-chip--round" aria-label="Remove the photo" title="Remove" onClick={remove}>
                <X size={18} strokeWidth={2.6} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
        <div className="maker-box maker-side">
          <StickerStylePicker disabled={busy} onPick={setStyle} />
        </div>
      </div>
      <div className="maker-foot">
        <button type="button" className="maker-main" disabled={busy} onClick={() => void actions.handleGenerateSticker()}>
          <Scissors size={20} strokeWidth={2.4} aria-hidden="true" />
          {busy ? 'Generating…' : 'Generate sticker'}
        </button>
        <p className="maker-note" aria-live="polite">{slow ? 'The first one takes longer: the cut-out tool is downloading' : busy ? 'This takes a few seconds' : 'The background comes off when you generate'}</p>
      </div>
    </section>
  );
}
