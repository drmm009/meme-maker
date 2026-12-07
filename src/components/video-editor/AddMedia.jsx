import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { useEditorStore } from '../../store/useVideoEditorStore';
import MediaLibrary from './MediaLibrary';
import { isLibrary } from './libraryKinds';
import { addMediaFile } from './mediaFile';
import { openVideoWriter } from './videoWriter';

const addItem = (item) => useEditorStore.getState().addItem(item);

// Every library, as the image editor's: full height over the whole editor, top bar included, in
// Sticker Studio's Templates look in the editors' orange (as the image editor's EDITOR_LIBRARY_LOOK).
const LOOK = 'sst-templates ie-tpl-orange';

// Everything that adds to the timeline: file pickers and the library sheets. The tool rail
// calls ref.open(kind) with one of: text, stickers, emoji, gifs, templates, photo, video, clips, sounds, audio.
const AddMedia = forwardRef(function AddMedia(_props, ref) {
  const [sheet, setSheet] = useState(null);
  const inputs = { photo: useRef(null), video: useRef(null), audio: useRef(null) };

  useImperativeHandle(ref, () => ({
    open(kind) {
      if (kind === 'text') {
        // New text opens in the writer, its words selected so the first letter replaces them.
        const before = new Set(useEditorStore.getState().items.map((i) => i.id));
        addItem({ type: 'text', text: 'NEW TEXT', durationMs: 3000, name: 'Text Block', color: '#ffffff', stroke: '#000000', fontSize: 100 });
        const added = useEditorStore.getState().items.find((i) => !before.has(i.id));
        if (added) openVideoWriter(added.id);
      } else if (inputs[kind]) {
        inputs[kind].current?.click();
      } else if (isLibrary(kind)) {
        setSheet(kind);
      }
    }
  }));

  const close = () => setSheet(null);
  const onFile = (type) => (e) => {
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
