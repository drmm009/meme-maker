// Notifications (NotificationsModal.css), opened by the header's bell. In the pages' iOS look, as the
// sign-in sheet: frosted glass from the bottom on a phone (a grabber to drag it down), centred on a wide
// screen, a menu under the bell on a desktop. A large title with how many are new, Mark all read and a close button; then the notifications
// as one list in two groups, New and Earlier, each a row: its kind's icon on a tile in the kind's colour
// (a dot on it while unread), the title and how long ago, the message, and its action in orange. A tap
// anywhere on a row does its action (App marks it read and closes the sheet). Nothing there: all caught
// up. Escape, a tap outside or dragging the grabber down closes it.
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { ArrowRight, Bell, Bot, Flame, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import ModalPortal from './ModalPortal';
import useEscape from './useEscape';
import './pages/iosLook.css';
import './NotificationsModal.css';

export interface AppNotification {
  id: string;
  type: 'trending' | 'feature' | 'ai' | 'tip' | string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  action?: { type: string; label: string; templateId?: string } | null;
}

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications?: AppNotification[];
  onMarkAllRead?: () => void;
  onNotificationAction?: (item: AppNotification) => void;
}

const CLOSE_PX = 70;

const KINDS: Record<string, LucideIcon> = { trending: Flame, feature: Sparkles, ai: Bot, tip: ShieldCheck };

// Titles saved before the redesign start with an emoji; the tile shows the kind now.
const plainTitle = (title: string) => title.replace(/^\p{Extended_Pictographic}️?\s*/u, '');

function Row({ item, onAction }: { item: AppNotification; onAction?: (item: AppNotification) => void }) {
  const kind = item.type in KINDS ? item.type : 'tip';
  const Icon = KINDS[kind];
  return (
    <li>
      <button type="button" className={`nt-row${item.read ? '' : ' is-new'}`} onClick={() => onAction?.(item)}>
        <span className={`nt-tile nt-tile--${kind}`} aria-hidden="true">
          <Icon size={20} strokeWidth={2.2} />
        </span>
        <span className="nt-body">
          <span className="nt-top">
            <span className="nt-title">{plainTitle(item.title)}</span>
            <span className="nt-time">{item.timestamp}</span>
          </span>
          <span className="nt-message">{item.message}</span>
          {item.action?.label && (
            <span className="nt-action">
              {item.action.label}
              <ArrowRight size={14} strokeWidth={2.6} aria-hidden="true" />
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

export default function NotificationsModal({
  isOpen,
  onClose,
  notifications = [],
  onMarkAllRead,
  onNotificationAction,
}: NotificationsModalProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const dragFrom = useRef<number | null>(null);
  const [dragY, setDragY] = useState(0);
  useEscape(isOpen, onClose);

  // Focus moves into the sheet as it opens and back to the bell as it closes.
  useEffect(() => {
    if (!isOpen) return undefined;
    const opener = document.activeElement;
    sheetRef.current?.focus();
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const fresh = notifications.filter((n) => !n.read);
  const earlier = notifications.filter((n) => n.read);

  const onGrab = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== undefined && e.button !== 0) return;
    dragFrom.current = e.clientY;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onGrabMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragFrom.current !== null) setDragY(Math.max(0, e.clientY - dragFrom.current));
  };
  const onGrabEnd = () => {
    if (dragFrom.current === null) return;
    dragFrom.current = null;
    if (dragY > CLOSE_PX) onClose();
    else setDragY(0);
  };

  return (
    <ModalPortal>
      <div className="ios ios-layer nt-backdrop" onClick={onClose} role="presentation">
        <div
          ref={sheetRef}
          className={`nt-sheet${dragY ? ' is-dragging' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="nt-title"
          tabIndex={-1}
          style={dragY ? { transform: `translateY(${dragY}px)` } : undefined}
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className="nt-grab"
            onPointerDown={onGrab}
            onPointerMove={onGrabMove}
            onPointerUp={onGrabEnd}
            onPointerCancel={onGrabEnd}
            aria-hidden="true"
          >
            <span className="nt-grabber" />
          </div>

          <header className="nt-head">
            <div className="nt-head-words">
              <h2 id="nt-title" className="nt-heading">
                Notifications
              </h2>
              <p className="nt-sub">{fresh.length ? `${fresh.length} new` : 'You’re all caught up'}</p>
            </div>
            {fresh.length > 0 && (
              <button type="button" className="nt-read-all" onClick={onMarkAllRead}>
                Mark all read
              </button>
            )}
            <button type="button" className="nt-close" onClick={onClose} aria-label="Close notifications">
              <X size={18} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </header>

          {/* Group labels are plain text naming their sections: App.css sizes every h3 as a heading. */}
          {notifications.length === 0 ? (
            <div className="nt-empty">
              <span className="nt-empty-icon" aria-hidden="true">
                <Bell size={28} strokeWidth={2} />
              </span>
              <p className="nt-empty-title">Nothing new yet</p>
              <p className="nt-empty-text">Fresh templates and new features will show up here.</p>
            </div>
          ) : (
            <div className="nt-groups">
              {fresh.length > 0 && (
                <section aria-labelledby="nt-new">
                  <p id="nt-new" className="nt-group-title">
                    New
                  </p>
                  <ul className="nt-list">
                    {fresh.map((item) => (
                      <Row key={item.id} item={item} onAction={onNotificationAction} />
                    ))}
                  </ul>
                </section>
              )}
              {earlier.length > 0 && (
                <section aria-labelledby="nt-earlier">
                  <p id="nt-earlier" className="nt-group-title">
                    Earlier
                  </p>
                  <ul className="nt-list">
                    {earlier.map((item) => (
                      <Row key={item.id} item={item} onAction={onNotificationAction} />
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </ModalPortal>
  );
}
