import type { ChangeEvent } from 'react';

/** The file input inside a label that looks like a button or a card. Unseen, but there for the keyboard (a `hidden`
    one can't be tabbed to); makerPage.css rings the label it is in. */
export default function FileInput({ accept, label, capture, disabled, onFile }: {
  accept: string;
  /** Its name, for screen readers. */
  label: string;
  /** Opens a phone's camera instead of its files. */
  capture?: 'user' | 'environment';
  disabled?: boolean;
  onFile: (e: ChangeEvent<HTMLInputElement>) => void;
}) {
  return <input className="maker-file" type="file" accept={accept} capture={capture} aria-label={label} disabled={disabled} onChange={onFile} />;
}
