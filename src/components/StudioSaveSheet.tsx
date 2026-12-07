// A save opened from My Studio (MyGallery.tsx), in a frosted bottom sheet (MyGallery.css "A save's
// sheet"): the grabber, the picture large with no box behind it (a sticker with a shadow round its
// outline; an exported video plays) and a frosted Edit pill on its top right corner (not for a GIF),
// then its name and "Meme · Today, 9:12 pm" with, on the right, round icon buttons: Share (the share
// sheet, or the clipboard where there is none, shown by a green tick for a moment), Download in
// orange, and Delete in red, which asks first (ConfirmDelete). Escape, a tap outside or dragging the grabber
// down closes it; Tab stays inside; focus returns to what opened it.
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Check, Download, Pencil, Share, Trash2, X } from 'lucide-react';
import ModalPortal from './ModalPortal';
import { useWideScreen } from './ui/useWideScreen';
import { STUDIO_KINDS, savedWhen } from './studioKinds';
import type { StudioItem, StudioMeme } from './studioKinds';

// Keeps Tab inside a dialog: from the last control back to the first, and the other way.
function trapFocus(e: KeyboardEvent, box: HTMLElement | null) {
  if (!box) return;
  const focusable = [
    ...box.querySelectorAll<HTMLElement>('button:not([disabled]), video[controls], [href], [tabindex]:not([tabindex="-1"])'),
  ];
  if (focusable.length === 0) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const active = document.activeElement;
  if (e.shiftKey && (active === first || active === box)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && active === last) {
    e.preventDefault();
    first.focus();
  }
}

// How far the grabber must be pulled down to close the sheet.
const CLOSE_PX = 70;

interface SaveSheetProps {
  it: StudioItem;
  onClose: () => void;
  resolveFull?: (meme: StudioMeme) => Promise<string>;
  getVideoFile?: (id: string) => Promise<Blob | null | undefined>;
  // Shares the save; says 'copied' when it went to the clipboard instead (no share sheet here).
  onShare: (it: StudioItem) => Promise<'shared' | 'copied' | 'downloaded' | void>;
  onEdit: (it: StudioItem) => void;
  onDownload: (it: StudioItem) => void;
  onDelete: (it: StudioItem) => void;
}

export function SaveSheet({
  it,
  onClose,
  resolveFull,
  getVideoFile,
  onShare,
  onEdit,
  onDownload,
  onDelete,
}: SaveSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  // On a desktop a window with a close button (no grabber to drag).
  const wide = useWideScreen();
  const dragFrom = useRef<number | null>(null);
  const [dragY, setDragY] = useState(0);
  const [full, setFull] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  // A moment of "Copied" on Share after it put the picture on the clipboard.
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const share = async () => {
    if ((await onShare(it)) === 'copied') setCopied(true);
  };

  useEffect(() => {
    const opener = document.activeElement;
    sheetRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'Tab') trapFocus(e, sheetRef.current);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [onClose]);

  // The full-size picture, once it's resolved.
  useEffect(() => {
    if (!it.meme || !resolveFull) return;
    let alive = true;
    resolveFull(it.meme)
      .then((url) => alive && url && setFull(url))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [it.meme, resolveFull]);

  // A video's exported file, to play.
  useEffect(() => {
    if (!it.video?.exportType || !getVideoFile) return;
    let alive = true;
    let url = '';
    getVideoFile(it.id)
      .then((blob) => {
        if (!alive || !blob) return;
        url = URL.createObjectURL(blob);
        setVideoUrl(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [it.id, it.video?.exportType, getVideoFile]);

  const onGrab = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== undefined && e.button !== 0) return;
    dragFrom.current = e.clientY;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onGrabMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragFrom.current === null) return;
    setDragY(Math.max(0, e.clientY - dragFrom.current));
  };
  const onGrabEnd = () => {
    if (dragFrom.current === null) return;
    dragFrom.current = null;
    if (dragY > CLOSE_PX) onClose();
    else setDragY(0);
  };

  const { label, Icon } = STUDIO_KINDS[it.kind];
  const hasFile = !it.video || Boolean(it.video.exportType);
  const isGifFile = it.video?.exportType === 'image/gif';
  const src = (isGifFile && videoUrl) || full || it.thumb;
  const canEdit = it.kind !== 'gif';

  return (
    <ModalPortal>
      <div className="ios ios-layer mg-sheet-backdrop" onClick={onClose} role="presentation">
        <div
          ref={sheetRef}
          className={`mg-sheet mg-sheet--${it.kind} ${dragY ? 'is-dragging' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={it.name}
          tabIndex={-1}
          style={dragY ? { transform: `translateY(${dragY}px)` } : undefined}
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className="mg-sheet-grab"
            onPointerDown={onGrab}
            onPointerMove={onGrabMove}
            onPointerUp={onGrabEnd}
            onPointerCancel={onGrabEnd}
            aria-hidden="true"
          >
            <span className="mg-sheet-grabber" />
          </div>
          {wide && (
            <button type="button" className="mg-sheet-close" onClick={onClose} aria-label="Close">
              <X size={18} aria-hidden="true" />
            </button>
          )}

          <div className="mg-sheet-pic">
            {/* The picture, with Edit on its top right corner. */}
            <div className="mg-sheet-frame">
              {videoUrl && !isGifFile ? (
                <video className="mg-sheet-media" src={videoUrl} controls autoPlay loop playsInline />
              ) : src ? (
                <img className="mg-sheet-media" src={src} alt={it.name} decoding="async" draggable={false} />
              ) : (
                <Icon className="mg-sheet-placeholder" aria-hidden="true" />
              )}
              {canEdit && (
                <button type="button" className="mg-sheet-edit" onClick={() => onEdit(it)}>
                  <Pencil size={15} strokeWidth={2.4} aria-hidden="true" />
                  Edit
                </button>
              )}
            </div>
          </div>

          <div className="mg-sheet-head">
            <div className="mg-sheet-text">
              <h3 className="mg-sheet-name" title={it.name}>
                {it.name}
              </h3>
              <p className="mg-sheet-when">
                {label} · {savedWhen(it.ms)}
              </p>
            </div>

            <div className="mg-sheet-tiles">
              {hasFile && (
                <button
                  type="button"
                  className={`mg-sheet-tile ${copied ? 'is-done' : ''}`}
                  onClick={share}
                  title={copied ? 'Copied' : 'Share'}
                >
                  {copied ? <Check size={19} strokeWidth={2.6} aria-hidden="true" /> : <Share size={19} aria-hidden="true" />}
                  <span className="mg-sr">Share</span>
                </button>
              )}
              {hasFile && (
                <button
                  type="button"
                  className="mg-sheet-tile mg-sheet-tile--primary"
                  onClick={() => onDownload(it)}
                  title="Download"
                >
                  <Download size={19} aria-hidden="true" />
                  <span className="mg-sr">Download</span>
                </button>
              )}
              <button
                type="button"
                className="mg-sheet-tile mg-sheet-tile--delete"
                onClick={() => onDelete(it)}
                title="Delete"
              >
                <Trash2 size={19} aria-hidden="true" />
                <span className="mg-sr">Delete</span>
              </button>
            </div>
          </div>
          <p className="mg-sr" role="status">
            {copied ? 'Copied to the clipboard' : ''}
          </p>

          {!hasFile && <p className="mg-sheet-note">Not exported yet. Edit it to export a video.</p>}
        </div>
      </div>
    </ModalPortal>
  );
}

interface ConfirmDeleteProps {
  name: string;
  kindLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

// Delete's confirmation, an iOS action sheet over everything: what goes and why it can't come back,
// a red Delete, and Cancel on its own below. Escape or a tap outside cancels; Cancel has the focus.
export function ConfirmDelete({ name, kindLabel, onConfirm, onCancel }: ConfirmDeleteProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement;
    cancelRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // The save's sheet underneath listens for Escape too; this closes only the question.
        e.stopImmediatePropagation();
        onCancel();
      } else if (e.key === 'Tab') trapFocus(e, boxRef.current);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [onCancel]);

  return (
    <ModalPortal>
      <div className="ios ios-layer mg-confirm-backdrop" onClick={onCancel} role="presentation">
        <div
          ref={boxRef}
          className="mg-confirm"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="mg-confirm-title"
          aria-describedby="mg-confirm-text"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mg-confirm-group">
            <div className="mg-confirm-message">
              <h3 id="mg-confirm-title" className="mg-confirm-title">
                Delete “{name}”?
              </h3>
              <p id="mg-confirm-text" className="mg-confirm-text">
                This {kindLabel.toLowerCase()} is only saved on this device, so it can’t be brought back.
              </p>
            </div>
            <button type="button" className="mg-confirm-btn mg-confirm-btn--delete" onClick={onConfirm}>
              Delete {kindLabel}
            </button>
          </div>
          <button ref={cancelRef} type="button" className="mg-confirm-btn mg-confirm-cancel" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </ModalPortal>
  );
}
