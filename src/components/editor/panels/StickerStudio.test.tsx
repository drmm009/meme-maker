// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react';
import { createMemeEditorStore, MemeEditorStoreContext } from '../store/useMemeEditorStore';
import type { EditorTemplate } from '../store/useMemeEditorStore';
import { LoadingImage, as } from '../../canvas/testing/fixtures';
import { createEditorUiStore, EditorUiStoreContext } from '../store/useEditorUiStore';
import { STICKER_PHOTO, makeStickerTemplate } from '../stickerMaker';
import StickerStudio from './StickerStudio';
import type { EditorActions } from './selection';

beforeEach(() => vi.stubGlobal('Image', LoadingImage));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderStudio(imageLayers: object[] = [], actions: Partial<EditorActions> = {}) {
  // (The layers are written with only what each case needs.)
  const template = as<EditorTemplate>({ ...makeStickerTemplate(), imageLayers });
  const doc = createMemeEditorStore(template);
  const ui = createEditorUiStore(template);
  render(
    <MemeEditorStoreContext.Provider value={doc}>
      <EditorUiStoreContext.Provider value={ui}>
        <StickerStudio actions={{ handleGenerateSticker: vi.fn(), ...actions } as unknown as EditorActions} />
      </EditorUiStoreContext.Provider>
    </MemeEditorStoreContext.Provider>,
  );
  return { doc, ui };
}

describe('StickerStudio', () => {
  const page = () => screen.getByRole('region', { name: 'Make a sticker' });

  const photos = (doc: ReturnType<typeof renderStudio>['doc']) => doc.getState().imageLayers.map((l) => l.url);

  it('with no photo: the card uploads one, with Camera and Templates under its button, and photos to try it on', async () => {
    const { doc, ui } = renderStudio();
    expect(within(page()).getByText('Turn a photo into a sticker')).toBeTruthy();
    // All of the card is the upload's label, and the keyboard can reach it.
    const upload = within(page()).getByLabelText<HTMLInputElement>('Upload a photo');
    expect(upload.closest('label')?.textContent).toContain('Turn a photo into a sticker');
    expect(upload.hidden).toBe(false);
    expect(within(page()).getByLabelText('Take a photo').getAttribute('capture')).toBe('environment');
    // Nothing to set or to press yet.
    expect(within(page()).queryByRole('radiogroup')).toBeNull();
    expect(within(page()).queryByRole('button', { name: 'Generate sticker' })).toBeNull();
    // Templates is the Templates browser; its pick becomes the photo.
    fireEvent.click(within(page()).getByRole('button', { name: 'Templates' }));
    expect(ui.getState().sheet).toBe('stickerGallery');
    // A photo to try, at one tap: eight of them, each found among our animals.
    const tries = within(within(page()).getByRole('region', { name: 'Or try it on one of these' })).getAllByRole('button');
    expect(tries).toHaveLength(8);
    const src = tries[0].querySelector('img')?.getAttribute('src');
    fireEvent.click(tries[0]);
    await waitFor(() => expect(photos(doc)).toEqual([src]));
    // Centred, and as big as a sticker's photo is.
    expect(doc.getState().imageLayers[0]).toMatchObject(STICKER_PHOTO);
  });

  it('takes a picture dropped on the card, and nothing else', async () => {
    const { doc } = renderStudio();
    const card = page().querySelector('.maker-start')!;
    const drop = (type: string) => fireEvent.drop(card, { dataTransfer: { files: [new File(['x'], 'x', { type })] } });
    fireEvent.dragOver(card);
    expect(within(page()).getByText('Drop it here')).toBeTruthy();
    drop('text/plain');
    expect(within(page()).getByText('Turn a photo into a sticker')).toBeTruthy();
    drop('image/png');
    await waitFor(() => expect(photos(doc)).toEqual([expect.stringMatching(/^data:image\/png/)]));
  });

  it('says so when a photo can’t be opened, and keeps the one there is', async () => {
    const { doc, ui } = renderStudio([{ id: 'p', url: 'photo.png', x: 0.5, y: 0.5 }]);
    fireEvent.change(screen.getByLabelText('Change the photo'), { target: { files: [new File(['broken'], 'a.heic', { type: 'image/heic' })] } });
    await waitFor(() => expect(ui.getState().pasteToast).toMatchObject({ error: true, text: expect.stringContaining('can’t be opened here') }));
    expect(photos(doc)).toEqual(['photo.png']);
  });

  it('with a photo: the outline styles, each on a finished sticker, and Generate', () => {
    const handleGenerateSticker = vi.fn();
    const { ui } = renderStudio([{ id: 'p', url: 'photo.png', x: 0.5, y: 0.5 }], { handleGenerateSticker });
    expect(within(page()).getByRole('img', { name: 'Your photo' }).getAttribute('src')).toBe('photo.png');
    const styles = within(page()).getByRole('radiogroup', { name: 'Sticker style' });
    const radios = within(styles).getAllByRole('radio');
    expect(radios.map((r) => r.textContent)).toEqual(['Classic', 'Bold', 'Comic', 'Pop', 'Clean', 'Retro']);
    // Not on the photo: it has no outline until it is cut out.
    expect(radios.some((r) => r.querySelector('img')?.getAttribute('src') === 'photo.png')).toBe(false);
    fireEvent.click(within(styles).getByRole('radio', { name: 'Retro' }));
    expect(ui.getState().stickerStyle).toBe('retro');
    expect(within(styles).getByRole('radio', { name: 'Retro' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(within(page()).getByRole('button', { name: 'Generate sticker' }));
    expect(handleGenerateSticker).toHaveBeenCalledTimes(1);
  });

  it('with a photo, Change puts another in its place, in one step to undo, and Remove goes back to the start card', async () => {
    const { doc } = renderStudio([{ id: 'p', url: 'photo.png', x: 0.5, y: 0.5 }]);
    const steps = doc.temporal.getState().pastStates.length;
    for (const name of ['one', 'two']) {
      fireEvent.change(screen.getByLabelText('Change the photo'), { target: { files: [new File([name], `${name}.png`, { type: 'image/png' })] } });
      await waitFor(() => expect(photos(doc)).toEqual([`data:image/png;base64,${btoa(name)}`]));
    }
    expect(doc.temporal.getState().pastStates.length).toBe(steps + 2);
    fireEvent.click(screen.getByRole('button', { name: 'Remove the photo' }));
    expect((doc.getState() as { imageLayers: unknown[] }).imageLayers).toHaveLength(0);
    expect(screen.getByLabelText('Upload a photo')).toBeTruthy();
  });

  it('while cutting out, says so and holds every control', () => {
    renderStudio([{ id: 'p', url: 'photo.png', x: 0.5, y: 0.5 }], { isRemovingBg: true } as Partial<EditorActions>);
    expect(screen.getByRole('status').textContent).toContain('Cutting out your sticker');
    expect((screen.getByRole('button', { name: 'Generating…' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('radio', { name: 'Classic' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Remove the photo' })).toBeNull();
    expect(screen.queryByLabelText('Change the photo')).toBeNull();
  });
});
