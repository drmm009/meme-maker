// The step between picking a template (on Home, Explore and their shelves) and the editor: a sheet
// with the template's picture at full size (a video's clip playing, muted), its name, category and
// source, a star for My Favorites, then Edit this meme and the makers that suit it (AI captions on a
// photo; Face swap too where this build has it), and a row of similar templates from its category,
// where a tap shows that one instead. In the pages' iOS look (pages/iosLook.css,
// templatePreviewSheet.css): from the bottom on a phone, centred on a wide screen; the close button,
// Escape, a tap outside or dragging the grabber down closes it (App closes it on Back too).
import { useEffect, useMemo, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Pencil, ScanFace, Star, Wand2, X } from 'lucide-react';
import ModalPortal from './ModalPortal';
import TemplateThumb from './TemplateThumb';
import { aiMemeTemplate } from './editor/aiMeme';
import { categoryName, isPhotoTemplate, isVideo, pictureOf, similarTemplates, sourceName } from './templatePreview';
import type { PreviewTemplate } from './templatePreview';
import { FACE_SWAP } from '../utils/features';
import { toggleFavorite, useFavorites } from '../utils/favorites';
import './pages/iosLook.css';
import './templatePreviewSheet.css';

// How far the grabber must be dragged down to close the sheet.
const CLOSE_DRAG = 60;

export default function TemplatePreviewSheet({ template, templates = [], onClose, onOpen, onPreview }: {
  template: PreviewTemplate | null;
  // The page's templates, for the similar row.
  templates?: readonly PreviewTemplate[];
  onClose: () => void;
  // Opens the editor on this template (with a maker's editorMode when one was picked).
  onOpen: (template: PreviewTemplate) => void;
  // Shows another template in the sheet (a similar one tapped).
  onPreview: (template: PreviewTemplate) => void;
}) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const favorites = useFavorites();
  const similar = useMemo(() => (template ? similarTemplates(template, templates) : []), [template, templates]);

  // On opening, and on each template shown: focus Edit, and close on Escape.
  const shownId = template?.id;
  useEffect(() => {
    if (shownId === undefined) return undefined;
    openRef.current?.focus();
    sheetRef.current?.scrollTo?.({ top: 0 });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [shownId]);

  if (!template) return null;

  const video = isVideo(template);
  const photo = isPhotoTemplate(template);
  const name = template.name || (video ? 'Video template' : 'Template');
  const id = String(template.id);
  const starred = favorites.includes(id);
  const source = sourceName(template);

  // Drag the grabber down: the sheet follows, and past CLOSE_DRAG it closes.
  const startDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    const startY = e.clientY;
    let dy = 0;
    sheet.style.transition = 'none';
    const move = (ev: PointerEvent) => {
      dy = Math.max(0, ev.clientY - startY);
      sheet.style.transform = `translateY(${dy}px)`;
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      sheet.style.transition = '';
      if (dy > CLOSE_DRAG) onClose();
      else sheet.style.transform = '';
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  return (
    <ModalPortal>
      <div className="ios ios-layer tp-backdrop" onClick={onClose} role="presentation">
        <div
          ref={sheetRef}
          className="tp-sheet"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tp-title"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="tp-handle" onPointerDown={startDrag} aria-hidden="true">
            <span className="tp-grabber" />
          </div>
          <button type="button" className="tp-close" onClick={onClose} aria-label="Close">
            <X strokeWidth={2.4} aria-hidden="true" />
          </button>

          <div className="tp-picture">
            {video && template.videoUrl ? (
              <video
                key={id}
                className="tp-media"
                src={template.videoUrl}
                poster={template.thumbnailUrl}
                autoPlay
                loop
                muted
                playsInline
                aria-label={name}
              />
            ) : (
              <TemplateThumb key={id} src={pictureOf(template)} fallbackSrc={template.fallbackUrl} alt={name} className="tp-media" />
            )}
          </div>

          <div className="tp-head">
            <div className="tp-words">
              <h2 className="tp-title" id="tp-title">{name}</h2>
              <p className="tp-meta">{[categoryName(template), source].filter(Boolean).join(' · ')}</p>
            </div>
            <button
              type="button"
              className={`tp-star${starred ? ' tp-star--on' : ''}`}
              aria-pressed={starred}
              aria-label={starred ? 'Remove from My Favorites' : 'Add to My Favorites'}
              onClick={() => toggleFavorite(id)}
            >
              <Star strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>

          <button ref={openRef} type="button" className="tp-edit" onClick={() => onOpen(template)}>
            <Pencil strokeWidth={2.3} aria-hidden="true" />
            {video ? 'Edit this video' : 'Edit this meme'}
          </button>

          {photo && (
            <div className="tp-makers" role="group" aria-label="Or start with">
              <button type="button" className="tp-maker" onClick={() => onOpen(aiMemeTemplate(template) as PreviewTemplate)}>
                <Wand2 strokeWidth={2.2} aria-hidden="true" />
                AI captions
              </button>
              {FACE_SWAP && (
                <button type="button" className="tp-maker" onClick={() => onOpen({ ...template, editorMode: 'faceswap' })}>
                  <ScanFace strokeWidth={2.2} aria-hidden="true" />
                  Face swap
                </button>
              )}
            </div>
          )}

          {similar.length > 0 && (
            <section className="tp-similar" aria-labelledby="tp-similar-title">
              <h3 className="tp-section" id="tp-similar-title">Similar templates</h3>
              <ul className="tp-row">
                {similar.map((t) => (
                  <li key={String(t.id)}>
                    <button type="button" className="tp-card" onClick={() => onPreview(t)}>
                      <TemplateThumb
                        src={pictureOf(t)}
                        fallbackSrc={t.fallbackUrl}
                        videoUrl={isVideo(t) ? t.videoUrl : undefined}
                        className="tp-card-img"
                      />
                      <span className="tp-card-name">{t.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </ModalPortal>
  );
}
