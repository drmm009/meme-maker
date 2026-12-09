import type { ChangeEvent, ReactNode } from 'react';
import { ImagePlus, ImageUp, X } from 'lucide-react';

type OnFile = (e: ChangeEvent<HTMLInputElement>) => void;

// A button that opens the device's photo picker (the editor's file input, as everywhere else).
export function PhotoPicker({ label, onFile, className, children }: { label: string; onFile: OnFile; className: string; children?: ReactNode }) {
  return (
    <label className={className} title={label}>
      {children ?? <ImagePlus size={18} strokeWidth={2} aria-hidden="true" />}
      <input type="file" accept="image/*" aria-label={label} onChange={onFile} hidden />
    </label>
  );
}

// A photo on the card as the Details form shows it, with Replace and a remove cross on it.
// `name` says whose photo it is in the buttons' labels ("post photo", "message 2 photo").
export function AttachedPhoto({
  src,
  name,
  onReplace,
  onRemove,
  className = '',
}: {
  src: string;
  name: string;
  onReplace: OnFile;
  onRemove: () => void;
  className?: string;
}) {
  return (
    <div className={`ie-cf-photo ${className}`.trim()}>
      <img className="ie-cf-photo-img" src={src} alt={`The ${name}`} />
      <button type="button" className="ie-cf-photo-remove" aria-label={`Remove ${name}`} title={`Remove ${name}`} onClick={onRemove}>
        <X size={16} strokeWidth={2.6} aria-hidden="true" />
      </button>
      <PhotoPicker label={`Replace ${name}`} onFile={onReplace} className="ie-cf-photo-replace">
        <ImageUp size={15} strokeWidth={2.2} aria-hidden="true" />
        Replace
      </PhotoPicker>
    </div>
  );
}
