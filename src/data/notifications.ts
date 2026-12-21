// The bell's tips: what the app can do, each opening it.
export interface AppNotification {
  id: string;
  type: 'ai' | 'feature' | 'tip';
  title: string;
  message: string;
  read: boolean;
  action?: { type: 'ai-prompt' | 'custom-builder' | 'gallery' | 'template'; label: string; templateId?: string };
}

export const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-ai-generator',
    type: 'ai',
    title: 'AI captions',
    message: 'Stuck for words? Type an idea and get four captions for your meme.',
    read: false,
    action: {
      type: 'ai-prompt',
      label: 'Try AI captions'
    }
  },
  {
    id: 'notif-curved-studio',
    type: 'feature',
    title: 'Curved text',
    message: 'Bend a caption into an arc or a full circle in the editor.',
    read: false,
    action: {
      type: 'custom-builder',
      label: 'Open studio'
    }
  },
  {
    id: 'notif-offline-first',
    type: 'tip',
    title: 'Keep your memes safe',
    message: 'Your saves stay on this device. Sign in or use Back up in My Studio to keep a copy somewhere else.',
    read: false,
    action: {
      type: 'gallery',
      label: 'My Studio'
    }
  }
];

// Today's tips, with the ones already read on this device marked so (`saved`: what it kept).
export function withReadMarks(saved: unknown): AppNotification[] {
  const read = new Set((Array.isArray(saved) ? saved : []).filter((n) => n?.read).map((n) => n.id));
  return INITIAL_NOTIFICATIONS.map((n) => ({ ...n, read: read.has(n.id) }));
}
