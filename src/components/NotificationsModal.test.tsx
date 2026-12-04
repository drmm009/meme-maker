// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import NotificationsModal from './NotificationsModal';
import type { AppNotification } from './NotificationsModal';

afterEach(() => cleanup());

const MOCK_NOTIFS: AppNotification[] = [
  {
    id: 'n1',
    type: 'trending',
    title: '🔥 Trending Meme Alert',
    message: 'Check out the latest trending template',
    timestamp: '5m ago',
    read: false,
    action: { label: 'Open Template', type: 'template', templateId: '123' },
  },
  {
    id: 'n2',
    type: 'feature',
    title: 'Studio Update',
    message: 'Curved text is live',
    timestamp: '1h ago',
    read: true,
    action: null,
  },
];

const renderSheet = (props: Partial<Parameters<typeof NotificationsModal>[0]> = {}) =>
  render(
    <NotificationsModal
      isOpen
      onClose={() => {}}
      notifications={MOCK_NOTIFS}
      onMarkAllRead={() => {}}
      onNotificationAction={() => {}}
      {...props}
    />
  );

describe('NotificationsModal', () => {
  it('is a sheet titled Notifications, saying how many are new', () => {
    renderSheet();
    expect(screen.getByRole('dialog', { name: 'Notifications' })).toBeTruthy();
    expect(screen.getByText('1 new')).toBeTruthy();
  });

  it('groups them as New and Earlier, a title without its old emoji', () => {
    renderSheet();
    const fresh = screen.getByRole('region', { name: 'New' });
    const earlier = screen.getByRole('region', { name: 'Earlier' });
    expect(within(fresh).getByText('Trending Meme Alert')).toBeTruthy();
    expect(within(fresh).getByText('Open Template')).toBeTruthy();
    expect(within(earlier).getByText('Studio Update')).toBeTruthy();
    expect(fresh.querySelector('.nt-row.is-new .nt-tile--trending')).toBeTruthy();
    expect(earlier.querySelector('.nt-row.is-new')).toBeNull();
  });

  it('does a notification’s action when its row is tapped', () => {
    const handleAction = vi.fn();
    renderSheet({ onNotificationAction: handleAction });
    fireEvent.click(screen.getByText('Open Template'));
    expect(handleAction).toHaveBeenCalledWith(MOCK_NOTIFS[0]);
    fireEvent.click(screen.getByRole('button', { name: /Studio Update/ }));
    expect(handleAction).toHaveBeenLastCalledWith(MOCK_NOTIFS[1]);
  });

  it('marks all read, offered only while some are new', () => {
    const handleMarkAllRead = vi.fn();
    const { unmount } = renderSheet({ onMarkAllRead: handleMarkAllRead });
    fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }));
    expect(handleMarkAllRead).toHaveBeenCalled();
    unmount();
    renderSheet({ notifications: MOCK_NOTIFS.map((n) => ({ ...n, read: true })) });
    expect(screen.queryByRole('button', { name: 'Mark all read' })).toBeNull();
    expect(screen.getByText('You’re all caught up')).toBeTruthy();
  });

  it('closes on the close button, a tap outside or Escape, but not a tap inside', () => {
    const onClose = vi.fn();
    renderSheet({ onClose });
    fireEvent.click(screen.getByRole('dialog'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Close notifications' }));
    fireEvent.click(document.querySelector('.nt-backdrop')!);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('says when there is nothing yet', () => {
    renderSheet({ notifications: [] });
    expect(screen.getByText('Nothing new yet')).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });
});
