import { useState } from 'react';
import type { ChangeEvent, DragEvent, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { motionAllowed } from '../home/motion';
import FileInput from './FileInput';
import MakerArt from './MakerArt';
import type { MakerId } from './MakerArt';
import './makerPage.css';

/** A maker's character on its start card, as big as the room above the words, sticking out over the card's top. It is
    pressed on, and does its one thing, as the page opens; never when motion is reduced or on a low-end phone. */
export function MakerSticker({ maker }: { maker: MakerId }) {
  const [moving] = useState(motionAllowed);
  return (
    <span className={`maker-sticker${moving ? ' is-play' : ''}`} aria-hidden="true">
      <MakerArt maker={maker} />
    </span>
  );
}

interface MakerStartProps {
  maker: MakerId;
  title: string;
  hint?: string;
  /** The one big button. All of the card above it does the same. */
  go: { label: string; Icon: LucideIcon; disabled?: boolean } & (
    /** A file to pick; one dropped on the card is taken too. */
    | { accept: string; onFile: (file: File) => void }
    | { onPick: () => void }
  );
  /** Quieter ways to start (`maker-more-btn` buttons). */
  children?: ReactNode;
  /** The card's name for screen readers, where the page has none for it. */
  label?: string;
  className?: string;
}

/** What a maker's page opens on: its card from Home grown large, in the same colour with the same character stuck on
    it, what to do in big words, and one big button; then the quieter ways to start. */
export default function MakerStart({ maker, title, hint, go, children, label, className = '' }: MakerStartProps) {
  const [dragging, setDragging] = useState(false);
  const file = 'accept' in go ? go : null;
  const kinds = file?.accept.split(',').map((a) => a.trim().split('/')[0]) ?? [];

  const drop = file && !go.disabled ? {
    onDragOver: (e: DragEvent) => { e.preventDefault(); setDragging(true); },
    onDragLeave: (e: DragEvent) => { e.preventDefault(); setDragging(false); },
    onDrop: (e: DragEvent) => {
      const dropped = e.dataTransfer.files?.[0];
      setDragging(false);
      e.preventDefault();
      if (!dropped || !kinds.some((k) => dropped.type.startsWith(`${k}/`))) return;
      // (The canvas it may be on takes drops too: only one of the two adds it.)
      e.stopPropagation();
      file.onFile(dropped);
    },
  } : {};

  const main = (
    <>
      <MakerSticker maker={maker} />
      <span className="maker-start-words">
        <span className="maker-start-title">{dragging ? 'Drop it here' : title}</span>
        {hint && <span className="maker-start-hint">{hint}</span>}
        <span className="maker-go">
          <go.Icon size={20} strokeWidth={2.4} aria-hidden="true" />
          {go.label}
        </span>
      </span>
    </>
  );

  return (
    <div className={`maker-start${dragging ? ' is-drag-over' : ''} ${className}`.trim()} data-maker={maker} role={label ? 'group' : undefined} aria-label={label} {...drop}>
      <div className="maker-start-in">
        {file ? (
          <label className={`maker-start-main${go.disabled ? ' is-disabled' : ''}`}>
            {main}
            <FileInput
              accept={file.accept}
              label={go.label}
              disabled={go.disabled}
              onFile={(e: ChangeEvent<HTMLInputElement>) => {
                const picked = e.target.files?.[0];
                if (picked) file.onFile(picked);
                e.target.value = '';
              }}
            />
          </label>
        ) : (
          <button type="button" className="maker-start-main" aria-label={go.label} disabled={go.disabled} onClick={'onPick' in go ? go.onPick : undefined}>
            {main}
          </button>
        )}
        {children && <div className="maker-more">{children}</div>}
      </div>
    </div>
  );
}
