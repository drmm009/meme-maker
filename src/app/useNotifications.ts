// The bell's tips (data/notifications.js), with which were read kept on this device.
import { useCallback, useEffect, useState } from 'react';
import { INITIAL_NOTIFICATIONS, withReadMarks } from '../data/notifications';

export type AppNotification = (typeof INITIAL_NOTIFICATIONS)[number];
const KEY = 'meme_studio_notifications';

const saved = (): AppNotification[] => {
  try {
    const kept = localStorage.getItem(KEY);
    if (kept) return withReadMarks(JSON.parse(kept));
  } catch { /* storage blocked or unreadable */ }
  return INITIAL_NOTIFICATIONS;
};

export function useNotifications() {
  const [notifications, setNotifications] = useState<AppNotification[]>(saved);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(notifications));
    } catch { /* storage blocked */ }
  }, [notifications]);

  const markAllRead = useCallback(() => setNotifications((list) => list.map((n) => ({ ...n, read: true }))), []);
  const markRead = useCallback((id: string) => setNotifications((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n))), []);

  return { notifications, unread: notifications.filter((n) => !n.read).length, markAllRead, markRead };
}
