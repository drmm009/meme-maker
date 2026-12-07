// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import MyGallery from './MyGallery';
import type { StudioMeme } from './MyGallery';
import { savedWhen } from './studioKinds';
import { desktopScreen } from './ui/desktopScreen.testing';

afterEach(() => cleanup());

const meme = (over: Partial<StudioMeme> = {}): StudioMeme => ({
  id: 'meme-1',
  name: 'My Meme',
  createdAt: '2026-01-01T00:00:00.000Z',
  thumbnailUrl: 'data:image/jpeg;base64,AAA',
  imageUrl: 'data:image/jpeg;base64,AAA',
  ...over,
});

const video = { id: 'v', name: 'Clip', savedAt: Date.parse('2026-01-02T00:00:00.000Z'), thumbnail: '', durationMs: 4000, exportType: null };

// A save's tile in the collage.
const tile = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name},`) });
// A kind chip, by its name (its count follows).
const chip = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}\\d+$`) });
const tileNames = () =>
  [...document.querySelectorAll('.mg-grid .mg-tile-name')].map((n) => n.textContent);

describe('MyGallery', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('shows loading state while gallery resolves IndexedDB', () => {
    render(<MyGallery savedMemes={[]} galleryReady={false} />);
    expect(screen.getByText(/loading your saves/i)).toBeTruthy();
  });

  it('shows empty state when ready with no memes', () => {
    render(<MyGallery savedMemes={[]} galleryReady />);
    expect(screen.getByText(/nothing saved yet/i)).toBeTruthy();
    // The account card shows whether or not there are saves; the chips only with saves.
    expect(screen.getByText('Only on this device')).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Show' })).toBeNull();
  });

  it('leads with the latest save, then the rest in one collage, newest first', () => {
    render(
      <MyGallery
        savedMemes={[
          meme({ id: 'm', name: 'Funny', createdAt: '2026-01-01T03:00:00.000Z' }),
          meme({ id: 's', name: 'Cat sticker', kind: 'sticker', createdAt: '2026-01-01T02:00:00.000Z' }),
          meme({ id: 'g', name: 'Dance', kind: 'gif', createdAt: '2026-01-01T01:00:00.000Z' }),
        ]}
        savedVideos={[video]}
        galleryReady
      />
    );
    const latest = screen.getByRole('region', { name: 'Latest save' });
    // The video is the newest.
    expect(within(latest).getByText('Clip')).toBeTruthy();
    expect(within(latest).getByText(/^Video · /)).toBeTruthy();
    // Not exported yet, so nothing to share.
    expect(within(latest).queryByRole('button', { name: /share|download/i })).toBeNull();
    // Four columns at the test window's width, so one save per column, newest first.
    expect(tileNames()).toEqual(['Funny', 'Cat sticker', 'Dance']);
    const chips = within(screen.getByRole('group', { name: 'Show' })).getAllByRole('button');
    expect(chips.map((c) => c.textContent)).toEqual(['All4', 'Memes1', 'Stickers1', 'GIFs1', 'Videos1']);
    expect(chip('All').getAttribute('aria-pressed')).toBe('true');
  });

  it('filters by kind from the chips, with no latest card', () => {
    render(
      <MyGallery
        savedMemes={[meme({ id: 'm', name: 'Funny' }), meme({ id: 's', name: 'Cat sticker', kind: 'sticker' })]}
        savedVideos={[video]}
        galleryReady
      />
    );
    fireEvent.click(chip('Stickers'));
    expect(chip('Stickers').getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByRole('region', { name: 'Latest save' })).toBeNull();
    expect(tileNames()).toEqual(['Cat sticker']);
    fireEvent.click(chip('Videos'));
    expect(tileNames()).toEqual(['Clip']);
    expect(screen.getByText('0:04')).toBeTruthy();
  });

  it('shows an empty kind with its maker', () => {
    const onMake = vi.fn();
    render(<MyGallery savedMemes={[meme()]} galleryReady onMake={onMake} />);
    fireEvent.click(chip('GIFs'));
    expect(screen.getByText(/no gifs yet/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Make a GIF' }));
    expect(onMake).toHaveBeenCalledWith('gif');
  });

  it('says when a save was made, or that the date is unknown', () => {
    expect(savedWhen(0)).toBe('Unknown date');
    const now = new Date(2026, 10, 24, 21, 0);
    expect(savedWhen(new Date(2026, 10, 24, 9, 12).getTime(), now)).toMatch(/^Today, /);
    expect(savedWhen(new Date(2026, 10, 23, 9, 12).getTime(), now)).toMatch(/^Yesterday, /);
    render(<MyGallery savedMemes={[meme({ id: 'a', name: 'A', createdAt: undefined })]} galleryReady />);
    fireEvent.click(chip('Memes'));
    expect(tile('A').textContent).toContain('Unknown date');
  });

  it('opens a save in a sheet with action tiles and resolves its full-size picture', async () => {
    const onResolveFullImage = vi.fn(async () => 'blob:http://localhost/full-res');
    render(<MyGallery savedMemes={[meme()]} galleryReady onResolveFullImage={onResolveFullImage} />);
    fireEvent.click(chip('Memes'));
    fireEvent.click(tile('My Meme'));
    const sheet = await screen.findByRole('dialog', { name: 'My Meme' });
    expect(within(sheet).getByText(/^Meme · /)).toBeTruthy();
    // Edit on the picture's corner; Share, Download (orange) and Delete beside the name.
    const buttons = within(sheet).getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual(['Edit', 'Share', 'Download', 'Delete']);
    expect(buttons[0].className).toBe('mg-sheet-edit');
    expect(buttons[2].className).toContain('mg-sheet-tile--primary');
    expect(onResolveFullImage).toHaveBeenCalled();
    await vi.waitFor(() =>
      expect(within(sheet).getByRole('img', { name: 'My Meme' }).getAttribute('src')).toBe('blob:http://localhost/full-res')
    );
    expect(screen.queryByRole('button', { name: 'Done' })).toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes the sheet on a tap outside it', async () => {
    render(<MyGallery savedMemes={[meme()]} galleryReady />);
    fireEvent.click(chip('Memes'));
    fireEvent.click(tile('My Meme'));
    const sheet = await screen.findByRole('dialog');
    fireEvent.click(sheet);
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.click(sheet.parentElement as HTMLElement);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens the latest save from its card', async () => {
    render(<MyGallery savedMemes={[meme()]} galleryReady />);
    const latest = screen.getByRole('region', { name: 'Latest save' });
    fireEvent.click(within(latest).getByRole('button', { name: /^Open My Meme, Meme, / }));
    expect(await screen.findByRole('dialog', { name: 'My Meme' })).toBeTruthy();
  });

  it('offers no Edit for a saved GIF', async () => {
    render(<MyGallery savedMemes={[meme({ name: 'Dance', kind: 'gif' })]} galleryReady />);
    fireEvent.click(chip('GIFs'));
    fireEvent.click(tile('Dance'));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByRole('button', { name: 'Download' })).toBeTruthy();
    expect(within(sheet).queryByRole('button', { name: 'Edit' })).toBeNull();
  });

  it('deletes from the sheet once confirmed, and Cancel or Escape keeps it', async () => {
    const onDeleteMeme = vi.fn();
    render(<MyGallery savedMemes={[meme()]} galleryReady onDeleteMeme={onDeleteMeme} />);
    fireEvent.click(chip('Memes'));
    fireEvent.click(tile('My Meme'));
    const sheet = await screen.findByRole('dialog');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Delete' }));
    const ask = screen.getByRole('alertdialog', { name: 'Delete “My Meme”?' });
    expect(within(ask).getByText(/only saved on this device/)).toBeTruthy();
    fireEvent.click(within(ask).getByRole('button', { name: 'Cancel' }));
    expect(onDeleteMeme).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'My Meme' })).toBeTruthy();

    fireEvent.click(within(sheet).getByRole('button', { name: 'Delete' }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    // Escape closed only the question, not the sheet under it.
    expect(screen.getByRole('dialog', { name: 'My Meme' })).toBeTruthy();

    fireEvent.click(within(sheet).getByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete Meme' }));
    expect(onDeleteMeme).toHaveBeenCalledWith('meme-1');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('searches the chosen kind by name from the Search button', () => {
    render(
      <MyGallery
        savedMemes={[meme({ id: 'm', name: 'Funny' }), meme({ id: 's', name: 'Cat sticker', kind: 'sticker' })]}
        galleryReady
      />
    );
    expect(screen.queryByLabelText('Search My Studio')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(screen.getByRole('button', { name: 'Search' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.change(screen.getByLabelText('Search My Studio'), { target: { value: 'cat' } });
    // Searching shows matches only: no latest card, no account card.
    expect(screen.queryByRole('region', { name: 'Latest save' })).toBeNull();
    expect(screen.queryByText('Only on this device')).toBeNull();
    expect(tileNames()).toEqual(['Cat sticker']);
    fireEvent.change(screen.getByLabelText('Search My Studio'), { target: { value: 'zzz' } });
    expect(screen.getByText('No Results for “zzz”')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear Search' }));
    expect(screen.getByRole('region', { name: 'Latest save' })).toBeTruthy();
    // With a kind picked, the search stays in that kind.
    fireEvent.click(chip('Memes'));
    fireEvent.change(screen.getByLabelText('Search My Studio'), { target: { value: 'cat' } });
    expect(screen.getByText('No Results for “cat”')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Search My Studio'), { target: { value: 'fun' } });
    expect(tileNames()).toEqual(['Funny']);
    // Closing the search clears it.
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(screen.queryByLabelText('Search My Studio')).toBeNull();
    expect(tileNames()).toEqual(['Funny']);
  });

  it('pulls down a menu from More, and closes it on Escape', () => {
    render(<MyGallery savedMemes={[meme({ name: 'Dance', kind: 'gif' })]} galleryReady />);
    fireEvent.click(chip('GIFs'));
    const more = screen.getByRole('button', { name: 'More for Dance' });
    expect(more.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(more);
    // A GIF can't be edited again.
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Download', 'Delete']);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('calls onDeleteMeme from the More menu once confirmed', () => {
    const onDeleteMeme = vi.fn();
    render(<MyGallery savedMemes={[meme()]} galleryReady onDeleteMeme={onDeleteMeme} />);
    fireEvent.click(chip('Memes'));
    fireEvent.click(screen.getByRole('button', { name: 'More for My Meme' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(onDeleteMeme).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Meme' }));
    expect(onDeleteMeme).toHaveBeenCalledWith('meme-1');
  });

  it('opens the Backup sheet from the account card, not the header', () => {
    render(<MyGallery savedMemes={[meme()]} galleryReady />);
    expect(screen.queryByRole('button', { name: 'Backup' })).toBeNull();
    const card = screen.getByRole('region', { name: 'Account' });
    expect(within(card).getByText('Not signed in')).toBeTruthy();
    fireEvent.click(within(card).getByRole('button', { name: /Only on this device.*Back up/ }));
    expect(screen.getByRole('dialog', { name: 'Backup' })).toBeTruthy();
  });

  it('only says where the saves are while the gallery loads', () => {
    render(<MyGallery savedMemes={[]} galleryReady={false} />);
    const card = screen.getByRole('region', { name: 'Account' });
    expect(within(card).getByText('Only on this device')).toBeTruthy();
    expect(within(card).queryByRole('button', { name: /Back up/ })).toBeNull();
  });

  it('opens the account sheet from Sign in', () => {
    const onOpenAccount = vi.fn();
    render(<MyGallery savedMemes={[]} galleryReady onOpenAccount={onOpenAccount} />);
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(onOpenAccount).toHaveBeenCalled();
  });

  it('offers Share where the browser can share files, on the latest card, in the sheet and in More', async () => {
    const share = vi.fn(async (_data: { files: File[] }) => {});
    Object.assign(navigator, { canShare: () => true, share });
    try {
      render(<MyGallery savedMemes={[meme()]} galleryReady />);
      const latest = screen.getByRole('region', { name: 'Latest save' });
      expect(within(latest).getByRole('button', { name: 'Download' })).toBeTruthy();
      fireEvent.click(within(latest).getByRole('button', { name: 'Share' }));
      await vi.waitFor(() => expect(share).toHaveBeenCalledTimes(1));
      expect(share.mock.calls[0]?.[0].files[0].name).toBe('my-meme.png');

      fireEvent.click(chip('Memes'));
      fireEvent.click(tile('My Meme'));
      const sheet = await screen.findByRole('dialog');
      expect(within(sheet).getAllByRole('button').map((b) => b.textContent)).toEqual(['Edit', 'Share', 'Download', 'Delete']);
      fireEvent.keyDown(window, { key: 'Escape' });

      fireEvent.click(screen.getByRole('button', { name: 'More for My Meme' }));
      expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Edit', 'Share', 'Download', 'Delete']);
    } finally {
      delete (navigator as unknown as Record<string, unknown>).canShare;
      delete (navigator as unknown as Record<string, unknown>).share;
    }
  });

  it('copies the picture to the clipboard from Share where there is no share sheet', async () => {
    const write = vi.fn(async (_items: unknown[]) => {});
    class FakeClipboardItem {
      constructor(public items: Record<string, Blob>) {}
    }
    vi.stubGlobal('ClipboardItem', FakeClipboardItem);
    Object.defineProperty(navigator, 'clipboard', { value: { write }, configurable: true });
    try {
      const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
      render(<MyGallery savedMemes={[meme({ thumbnailUrl: png, imageUrl: png })]} galleryReady />);
      fireEvent.click(chip('Memes'));
      fireEvent.click(tile('My Meme'));
      const sheet = await screen.findByRole('dialog');
      fireEvent.click(within(sheet).getByRole('button', { name: 'Share' }));
      await vi.waitFor(() => expect(write).toHaveBeenCalledTimes(1));
      expect(await within(sheet).findByText('Copied to the clipboard')).toBeTruthy();
      expect(within(sheet).getByRole('button', { name: 'Share' }).getAttribute('title')).toBe('Copied');
    } finally {
      vi.unstubAllGlobals();
      delete (navigator as unknown as Record<string, unknown>).clipboard;
    }
  });
});

describe('MyGallery on a desktop', () => {
  let phone = () => {};
  beforeEach(() => {
    phone = desktopScreen();
  });
  afterEach(() => phone());

  it('offers every maker while there is nothing saved', () => {
    render(<MyGallery savedMemes={[]} galleryReady />);
    expect([...document.querySelectorAll('.mg-make')].map((b) => b.textContent)).toEqual(['Make a meme', 'Make a sticker', 'Make a GIF', 'Make a video']);
  });

  it('has every save in the grid and Search always open', () => {
    render(<MyGallery savedMemes={[meme({ id: 'a', name: 'Newest', createdAt: '2026-01-02T00:00:00.000Z' }), meme({ id: 'b', name: 'Older' })]} galleryReady />);
    expect(screen.queryByRole('region', { name: 'Latest save' })).toBeNull();
    expect(tileNames()).toEqual(['Newest', 'Older']);
    expect(screen.getByRole('searchbox')).toBeTruthy();
  });

  it('closes a save’s window from its close button', async () => {
    render(<MyGallery savedMemes={[meme()]} galleryReady />);
    fireEvent.click(tile('My Meme'));
    fireEvent.click(await screen.findByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
