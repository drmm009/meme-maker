// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, act } from '@testing-library/react';
import CardFormSheet from './CardFormSheet';
import { createMemeEditorStore, MemeEditorStoreContext } from '../store/useMemeEditorStore';
import { createEditorUiStore, EditorUiStoreContext } from '../store/useEditorUiStore';
import { MEME_TEMPLATES as templates } from '../../../data/templates';
import type { EditorActions } from './selection';

type Card = Record<string, any>;
type Api = { getState: () => Record<string, any> };
let doc: Api;

// jsdom decodes no pictures: this one "loads" at once, 1600 x 900.
class LoadingImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  naturalWidth = 1600;
  naturalHeight = 900;
  set src(_url: string) { setTimeout(() => this.onload?.(), 0); }
}

const open = (templateId: string) => {
  const template = templates.find((t: { id: string }) => t.id === templateId);
  doc = createMemeEditorStore(template) as unknown as Api;
  const ui = createEditorUiStore(template) as unknown as Api;
  return render(
    <MemeEditorStoreContext.Provider value={doc as never}>
      <EditorUiStoreContext.Provider value={ui as never}>
        <CardFormSheet actions={{} as EditorActions} onClose={() => {}} />
      </EditorUiStoreContext.Provider>
    </MemeEditorStoreContext.Provider>,
  );
};
const card = (): Card => doc.getState().captions[0];
const pickFile = (label: string, type = 'image/png') =>
  fireEvent.change(screen.getByLabelText(label), { target: { files: [new File(['px'], 'photo.png', { type })] } });

beforeEach(() => vi.stubGlobal('Image', LoadingImage));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('CardFormSheet photos', () => {
  it('attaches a photo to a tweet, then replaces and removes it, each an undo step', async () => {
    open('social-tweet-card');
    expect(card().tweetImage).toBeUndefined();

    pickFile('Add a photo to the post');
    await waitFor(() => expect(card().tweetImage).toMatchObject({ width: 1600, height: 900, url: expect.stringMatching(/^data:image\/png/) }));
    expect(screen.getByRole('img', { name: 'The post photo' })).toBeTruthy();
    expect(screen.queryByLabelText('Add a photo to the post')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Remove post photo' }));
    expect(card().tweetImage).toBeNull();
    expect(screen.getByLabelText('Add a photo to the post')).toBeTruthy();

    act(() => doc.getState().undo());
    expect(card().tweetImage).toMatchObject({ width: 1600 });
    act(() => doc.getState().undo());
    expect(card().tweetImage).toBeUndefined();
  });

  it('ignores a file that is not a picture', async () => {
    open('social-tweet-card');
    pickFile('Add a photo to the post', 'text/plain');
    await new Promise((r) => setTimeout(r, 10));
    expect(card().tweetImage).toBeUndefined();
  });

  it('makes a WhatsApp message a photo message with a caption, and adds new photo messages', async () => {
    open('social-whatsapp-card');
    const count = card().waMessages.length;

    pickFile('Add a photo to message 2');
    await waitFor(() => expect(card().waMessages[1].image).toMatchObject({ width: 1600, height: 900 }));
    expect(card().waMessages[1].text).toMatch(/advertising/); // the words stay, as its caption
    expect(screen.getByLabelText('Message 2 caption')).toBeTruthy();
    expect(screen.queryByLabelText('Add a photo to message 2')).toBeNull();

    pickFile('Add a photo message');
    await waitFor(() => expect(card().waMessages).toHaveLength(count + 1));
    const added = card().waMessages[count];
    expect(added).toMatchObject({ text: '', image: { width: 1600 } });
    expect(added.direction).toBe(card().waMessages[count - 1].direction === 'sent' ? 'received' : 'sent');

    fireEvent.click(screen.getByRole('button', { name: 'Remove message 2 photo' }));
    expect(card().waMessages[1].image).toBeNull();
    expect(card().waMessages[1].text).toMatch(/advertising/);
  });

  it('puts the Instagram post photo in Details, with its size, and takes it away', async () => {
    open('social-instagram-card');
    pickFile('Add the post photo');
    await waitFor(() => expect(card().igPostImageSize).toEqual({ width: 1600, height: 900 }));
    expect(card().igPostImage).toMatch(/^data:image\/png/);

    fireEvent.click(screen.getByRole('button', { name: 'Remove post photo' }));
    expect(card()).toMatchObject({ igPostImage: null, igPostImageSize: null });
    expect(screen.getByLabelText('Add the post photo')).toBeTruthy();
  });
});
