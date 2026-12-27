import { useEffect, useRef } from 'react';
import { PenLine } from 'lucide-react';
import { useMemeEditorStore } from '../store/useMemeEditorStore';
import { useEditorUiStore, useEditorUiStoreApi } from '../store/useEditorUiStore';
import { LOCKED } from '../hooks/useUnlock';
import { showNote } from '../note';
import { primeKeyboard } from '../panels/textWriterKeyboard';
import { isSocialCard } from './blankMeme';
import type { MemeCaption } from '../../../model/memeDocument';
import { inReadingOrder } from './readingOrder';
import './memeWords.css';

/** The words on the meme, as chips over the Text tab's tools and over a selected text's (EditorPanels): most memes need
    only these changed, and a tap opens one to write in (the writing mode, TextWriter), without finding it on the
    picture first. */
export default function MemeWords() {
  const captions = useMemeEditorStore((s) => s.captions);
  const activeLayerId = useMemeEditorStore((s) => s.activeLayerId);
  const setActiveLayerId = useMemeEditorStore((s) => s.setActiveLayerId);
  const openWriter = useEditorUiStore((s) => s.openWriter);
  const ui = useEditorUiStoreApi();
  const row = useRef<HTMLDivElement>(null);
  // The one picked on the picture comes into view here too.
  useEffect(() => { row.current?.querySelector('.is-on')?.scrollIntoView?.({ block: 'nearest', inline: 'center' }); }, [activeLayerId]);
  const texts = inReadingOrder(captions.filter((c) => !isSocialCard(c) && !c.hidden && String(c.text || '').trim()));
  if (!texts.length) return null;

  // (A locked one is picked, its tools then being Unlock.)
  const write = ({ id, locked }: MemeCaption) => {
    if (!locked) primeKeyboard();
    setActiveLayerId(id);
    if (locked) showNote(ui, LOCKED, true);
    else openWriter(id);
  };
  return (
    <div ref={row} className="ie-words" role="group" aria-label="Words on the meme">
      {texts.map((c) => {
        const words = String(c.text).trim().replace(/\s+/g, ' ');
        return (
          <button key={c.id} type="button" className={`ie-word${c.id === activeLayerId ? ' is-on' : ''}`} aria-label={`Edit “${words}”`} title="Edit these words" onClick={() => write(c)}>
            <PenLine size={15} strokeWidth={2.4} aria-hidden="true" />
            <span>{words}</span>
          </button>
        );
      })}
    </div>
  );
}
