import { forwardRef, useImperativeHandle, useRef, useState, type ChangeEvent, type RefObject } from 'react';
import { useEditorStore, type NewClip } from '../../store/useVideoEditorStore';
import MediaLibrary from './MediaLibrary';
import { isLibrary, type LibraryKind } from './libraryKinds';
import { addMediaFile, type MediaType } from './mediaFile';
import { openVideoWriter } from './videoWriter';

const addItem = (item: NewClip) => useEditorStore.getState().addItem(item);

// open(kind): text, a library, or a file picker (photo, video, audio).
export interface AddMediaHandle { open: (kind: string) => void }
type FileKind = 'photo' | 'video' | 'audio';

// Every library, as the image editor's: full height over the whole editor, top bar included, in
// Sticker Studio's Templates look in the editors' orange (as the image editor's EDITOR_LIBRARY_LOOK).
const LOOK = 'sst-templates ie-tpl-orange';

// Everything that adds to the timeline: file pickers and the library sheets. The tool rail
// calls ref.open(kind) with one of: text, stickers, emoji, gifs, templates, photo, video, clips, sounds, audio.
const AddMedia = forwardRef<AddMediaHandle>(function AddMedia(_props, ref) {
  const [sheet, setSheet] = useState<LibraryKind | null>(null);
  const inputs: Record<FileKind, RefObject<HTMLInputElement | null>> = {
    photo: useRef<HTMLInputElement>(null), video: useRef<HTMLInputElement>(null), audio: useRef<HTMLInputElement>(null),
  };

  useImperativeHandle(ref, () => ({
    open(kind) {
      if (kind === 'text') {
        // New text opens in the writer, its words selected so the first letter replaces them.
        const before = new Set(useEditorStore.getState().items.map((i) => i.id));
        addItem({ type: 'text', text: 'NEW TEXT', durationMs: 3000, name: 'Text Block', color: '#ffffff', stroke: '#000000', fontSize: 100 });
        const added = useEditorStore.getState().items.find((i) => !before.has(i.id));
        if (added) openVideoWriter(added.id);
      } else if (kind in inputs) {
        inputs[kind as FileKind].current?.click();
      } else if (isLibrary(kind)) {
        setSheet(kind);
      }
    }
  }));

  const close = () => setSheet(null);
  const onFile = (type: MediaType) => (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // A video onto an empty canvas sets the canvas to its shape (as a link or template does).
    if (file) addMediaFile(file, type, { fitCanvas: true });
    e.target.value = '';
  };

  return (
    <>
      <input type="file" ref={inputs.photo} hidden accept="image/*" onChange={onFile('image')} />
      <input type="file" ref={inputs.video} hidden accept="video/*" onChange={onFile('video')} />
      <input type="file" ref={inputs.audio} hidden accept="audio/*" onChange={onFile('audio')} />
      {sheet && <div className="vt-library ie-panels--full"><MediaLibrary kind={sheet} onClose={close} look={LOOK} /></div>}
    </>
  );
});

export default AddMedia;
