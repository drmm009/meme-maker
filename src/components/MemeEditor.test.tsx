// @vitest-environment jsdom
// Smoke tests guarding the MemeEditor refactor (docs/plans/meme-editor-split.md).
// CanvasEditor (Konva) is replaced by a stub that records the props MemeEditor
// passes it, so these tests assert on editor state rather than pixels.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, act, within, waitFor } from '@testing-library/react';
import type { CanvasEditorProps } from './CanvasEditor';
import type { EditorTemplate, MemeEditorState } from './editor/store/useMemeEditorStore';
import type { EditorUiState } from './editor/store/useEditorUiStore';
import { LoadingImage } from './canvas/testing/fixtures';
import { READY_MADE } from '../data/aiMemeCaptions';

// What the stub canvas last rendered with: the document and brush it reads from the stores, then
// MemeEditor's own props (every callback given).
type StubDoc = Pick<MemeEditorState, 'captions' | 'stickers' | 'imageLayers' | 'drawings' | 'activeLayerId' | 'canvasFlipX'
  | 'canvasBgColor' | 'canvasHeader' | 'canvasFooter' | 'canvasBgGradient' | 'memeStyle' | 'demotivational' | 'aspectRatio' | 'imageFilters'>
  & { template: MemeEditorState['activeTemplate']; drawTool: EditorUiState['drawTool'] };
type StubProps = Omit<StubDoc, 'drawings'> & Omit<{ [K in keyof CanvasEditorProps]-?: NonNullable<CanvasEditorProps[K]> }, 'onDeleteLayer' | 'onAddDrawing'>
  & {
    // MemeEditor's handleDeleteLayer, which takes the layer to delete (else the selected one).
    onDeleteLayer: (id?: string) => void;
    // Some tests hand it a drawing in an older shape, to see the editor cope.
    onAddDrawing: (drawing: object) => void;
    // A drawing's fields whatever its kind (a shape's, a stroke's).
    drawings: (MemeEditorState['drawings'][number] & { zIndex?: number; hidden?: boolean; shape?: string })[];
  };

// `animation` stands in for the moving layers' controls the real canvas carries (canvas/media).
// props and ui are set on each render of the stub (null! before the first: each test renders first).
const canvas: { props: StubProps; ui: EditorUiState; animation: unknown } = { props: null!, ui: null!, animation: undefined };

vi.mock('./CanvasEditor', async () => {
  const React = await import('react');
  const { useMemeEditorStore } = await import('./editor/store/useMemeEditorStore');
  const { useEditorUiStore } = await import('./editor/store/useEditorUiStore');
  const CanvasEditorStub = React.forwardRef<unknown, CanvasEditorProps>(function CanvasEditorStub(ownProps, ref) {
    // The real CanvasEditor reads the meme and drawing settings from the stores;
    // record them alongside its props so tests see everything it renders from.
    const doc = useMemeEditorStore((s) => s);
    const ui = useEditorUiStore((s) => s);
    const props = {
      captions: doc.captions,
      stickers: doc.stickers,
      imageLayers: doc.imageLayers,
      drawings: doc.drawings,
      activeLayerId: doc.activeLayerId,
      canvasFlipX: doc.canvasFlipX,
      canvasBgColor: doc.canvasBgColor,
      canvasHeader: doc.canvasHeader,
      canvasFooter: doc.canvasFooter,
      canvasBgGradient: doc.canvasBgGradient,
      memeStyle: doc.memeStyle,
      demotivational: doc.demotivational,
      aspectRatio: doc.aspectRatio,
      imageFilters: doc.imageFilters,
      template: doc.activeTemplate,
      drawTool: ui.drawTool,
      ...ownProps,
    };
    canvas.props = props as StubProps;
    canvas.ui = ui;
    // Like the real canvas, say whether it's tall (here: the portrait shapes, no bands).
    const tall = ['4:5', '9:16'].includes(doc.aspectRatio);
    const setCanvasTall = ui.setCanvasTall;
    React.useEffect(() => { setCanvasTall(tall); }, [tall, setCanvasTall]);
    React.useImperativeHandle(ref, () => ({ toDataURL: () => 'data:image/png;base64,STUB', get animation() { return canvas.animation; } }));
    return (
      <div data-testid="canvas-stub">
        {props.captions.map((c) => (
          <span key={c.id} data-testid="caption">{c.text}</span>
        ))}
        {props.stickers.map((s) => (
          <span key={s.id} data-testid="sticker">{s.emoji}</span>
        ))}
      </div>
    );
  });
  return {
    default: CanvasEditorStub,
    TWEET_TREND_PRESETS: { viral: { label: '#1 Trending', topic: 'Trending in World', text: 'metrics' } },
  };
});
vi.mock('../utils/photoCutout', () => ({ cutOutPhoto: vi.fn(), prepareCutOut: async () => {} }));
vi.mock('canvas-confetti', () => ({ default: vi.fn() }));
vi.mock('../services/memeService', () => ({ fetchOpenSourceMemes: vi.fn(() => Promise.resolve([])) }));
vi.mock('../utils/faceGraftEngine', () => ({ fuseFaceIntoTemplate: vi.fn() }));
vi.mock('../utils/memeDraftStore', async (importOriginal) => ({ ...(await importOriginal()), loadMemeDraft: async () => null, saveMemeDraft: async () => {} }));

import MemeEditor from './MemeEditor';
import { aiBlankTemplate } from './editor/aiMeme';
import { TEXT_LOOKS } from './editor/tools/textLooks';

const TEMPLATE: EditorTemplate = {
  id: 'test-template',
  name: 'Test Template',
  imageUrl: '/images/creator-drake.jpg',
};

function stubBrowserAPIs() {
  window.matchMedia = window.matchMedia || (() => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  }) as unknown as MediaQueryList);
  window.ResizeObserver = window.ResizeObserver || class { observe() {} unobserve() {} disconnect() {} };
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView || (() => {});
  Element.prototype.scrollTo = Element.prototype.scrollTo || (() => {});
  globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline'));
}

const captionTexts = () => screen.queryAllByTestId('caption').map((el) => el.textContent);
const deselect = () => act(() => canvas.props.onSelectLayer(null));
const undoButton = () => screen.getByTitle<HTMLButtonElement>('Undo');
const redoButton = () => screen.getByTitle<HTMLButtonElement>('Redo');
// Each dock tab shows a strip of its tools above the dock; some tools open a sheet under the strip.
const bar = () => screen.getByRole('navigation', { name: 'Editor tools' });
const sheet = (name: string) => screen.getByRole('dialog', { name });
const strip = (name: string) => screen.getByRole('toolbar', { name });
const openSection = (title: string) => fireEvent.click(within(bar()).getByTitle(title));
// Sheets close from their handle (or a tap around the canvas).
const closeSheet = () => fireEvent.click(screen.getByLabelText(/^Close /));
// The Text strip, opening it from the dock unless it already shows.
const textStrip = () => {
  if (!screen.queryByRole('toolbar', { name: 'Text tools' })) openSection('Text');
  return strip('Text tools');
};
const addTextFromMenu = () => fireEvent.click(within(textStrip()).getByText('Add Text'));
const openTextSheet = () => act(() => canvas.ui.openSheet('text'));
// Hidden (no accessible name) until the real canvas reports where the layer is, so find it by label.
const canvasStrip = () => screen.getByRole('toolbar', { name: 'Canvas tools' });
const layerToolbar = () => screen.getByLabelText('Layer tools');
// A button on the selected layer's pill, by its name (a text's pill has icons only).
const pill = (name: string | RegExp) => within(layerToolbar()).getByRole<HTMLButtonElement>('button', { name });

function renderEditor(template = TEMPLATE, onSaveToGallery = vi.fn()) {
  return render(<MemeEditor template={template} onBack={vi.fn()} onSaveToGallery={onSaveToGallery} />);
}

describe('MemeEditor', () => {
  beforeEach(() => {
    stubBrowserAPIs();
    localStorage.clear();
    // The first-run tour has its own test; keep it out of the others' way.
    localStorage.setItem('meme-maker-editor-tour-v1', JSON.stringify('done'));
    canvas.props = null!;
    canvas.ui = null!;
    // A browser that can share files: the Export sheet has Share only there.
    Object.assign(navigator, { canShare: () => true, share: async () => {} });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    canvas.animation = undefined;
    for (const k of ['canShare', 'share']) delete (navigator as unknown as Record<string, unknown>)[k];
  });

  it('renders with default top/bottom captions for a plain template', () => {
    renderEditor();
    expect(screen.getByTestId('canvas-stub')).toBeTruthy();
    expect(captionTexts()).toEqual(['TOP TEXT', 'BOTTOM TEXT']);
    expect(canvas.props.imageUrl).toBeTruthy();
  }, 60000);

  it('uses the template captions when provided', () => {
    renderEditor({ ...TEMPLATE, captions: [{ text: 'ME', x: 0.5, y: 0.2 }, { text: 'ALSO ME', x: 0.5, y: 0.8 }] });
    expect(captionTexts()).toEqual(['ME', 'ALSO ME']);
  }, 30000);

  it('adds a caption from the Text tab and selects it', () => {
    renderEditor();
    addTextFromMenu();
    expect(captionTexts()).toEqual(['TOP TEXT', 'BOTTOM TEXT', 'NEW TEXT']);
    const added = canvas.props.captions[2];
    expect(canvas.props.activeLayerId).toBe(added.id);
  }, 30000);

  it('edits a caption’s words in the writing mode', () => {
    renderEditor();
    const [top] = canvas.props.captions;
    act(() => canvas.ui.openWriter(top.id));
    fireEvent.change(screen.getByLabelText<HTMLTextAreaElement>('Words'), { target: { value: 'WHEN THE TESTS PASS' } });
    expect(captionTexts()[0]).toBe('WHEN THE TESTS PASS');
  }, 30000);

  it('undoes and redoes adding a caption', () => {
    renderEditor();
    expect(undoButton().disabled).toBe(true);

    addTextFromMenu();
    expect(captionTexts()).toHaveLength(3);
    expect(undoButton().disabled).toBe(false);

    fireEvent.click(undoButton());
    expect(captionTexts()).toEqual(['TOP TEXT', 'BOTTOM TEXT']);
    expect(redoButton().disabled).toBe(false);

    fireEvent.click(redoButton());
    expect(captionTexts()).toEqual(['TOP TEXT', 'BOTTOM TEXT', 'NEW TEXT']);
  }, 30000);

  it('deletes a layer and can undo the delete', () => {
    renderEditor();
    const [top] = canvas.props.captions;
    act(() => canvas.props.onDeleteLayer(top.id));
    expect(captionTexts()).toEqual(['BOTTOM TEXT']);

    fireEvent.click(undoButton());
    expect(captionTexts()).toEqual(['TOP TEXT', 'BOTTOM TEXT']);
  }, 30000);

  it('a band comes on alone, with no text layer', () => {
    renderEditor();
    openSection('Canvas colour, bands and watermark');
    fireEvent.click(within(canvasStrip()).getByText('Bars'));
    expect(canvas.props.canvasHeader.enabled).toBe(true);
    expect(captionTexts()).toEqual(['TOP TEXT', 'BOTTOM TEXT']);
    expect(within(sheet('Header & footer')).getByRole('switch', { name: 'Header' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(within(sheet('Header & footer')).getByRole('switch', { name: 'Footer' }));
    expect(canvas.props.canvasFooter.enabled).toBe(true);
    expect(captionTexts()).toEqual(['TOP TEXT', 'BOTTOM TEXT']);
  }, 30000);

  it('keeps independent captions after several adds', () => {
    renderEditor();
    addTextFromMenu();
    deselect();
    addTextFromMenu();
    const ids = canvas.props.captions.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(captionTexts()).toHaveLength(4);
  }, 30000);

  it('every dock tab shows its tool strip; tapping the tab again keeps it', () => {
    renderEditor();
    // Each tab's tools, and after them what it has ready to add at one tap.
    const strips: [string, string, string[], string[]?][] = [
      ['Photos, videos, stickers and emoji', 'Media tools', ['Photo', 'Templates', 'Stickers', 'Emoji'], ['Shades', 'Lasers', 'Doge', 'Pepe', 'Sad Pepe', 'Crown', 'Clown', 'Troll', 'Hit', 'Cap', 'Horns', 'Santa']],
      ['AI tools and photo filters', 'AI and filter tools', ['Filters', 'Background', 'AI Caption', 'Face Swap']],
      ['Draw on the meme', 'Draw tools', ['Brush', 'Glow', 'Marker', 'Eraser', 'Shapes']],
      ['Canvas colour, bands and watermark', 'Canvas tools', ['Meme Style', 'Canvas Style', 'Bars', 'Censor', 'Watermark']],
      ['Text', 'Text tools', ['Add Text', 'Bubble', 'Social Card'], TEXT_LOOKS.map((l) => l.label)],
    ];
    for (const [tab, name, tools, ready = []] of strips) {
      openSection(tab);
      expect(within(strip(name)).getAllByText(/./).map((el) => el.textContent), name).toEqual([...tools, ...ready]);
      expect(within(bar()).getByTitle(tab).getAttribute('aria-pressed')).toBe('true');
      expect(screen.queryByRole('dialog')).toBeNull();
    }
    openSection('Text');
    expect(strip('Text tools')).toBeTruthy();
  }, 30000);

  it('a ready-made look adds text in it, to write at once, and a ready sticker lands selected', () => {
    renderEditor();
    fireEvent.click(within(textStrip()).getByText('Label'));
    const added = canvas.props.captions.at(-1)!;
    expect(added).toMatchObject({ text: 'NEW TEXT', ...TEXT_LOOKS.find((l) => l.id === 'label')!.look });
    expect(canvas.props.activeLayerId).toBe(added.id);
    expect(screen.getByRole('dialog', { name: 'Write text' })).toBeTruthy();
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Done' }));

    openSection('Photos, videos, stickers and emoji');
    fireEvent.click(within(strip('Media tools')).getByText('Doge'));
    expect(canvas.props.stickers).toHaveLength(1);
    expect(canvas.props.activeLayerId).toBe(canvas.props.stickers[0].id);
  }, 30000);

  it('the words on the meme are chips over the Text tools, and over a text picked: a tap writes in one', () => {
    renderEditor({ ...TEMPLATE, captions: [{ text: 'right', x: 0.8, y: 0.62 }, { text: 'under', x: 0.5, y: 0.9 }, { text: 'left', x: 0.2, y: 0.66 }] });
    const chips = () => within(screen.getByRole('group', { name: 'Words on the meme' })).getAllByRole('button');
    expect(chips().map((b) => b.textContent)).toEqual(['left', 'right', 'under']);
    fireEvent.click(chips()[0]);
    const writer = screen.getByRole('dialog', { name: 'Write text' });
    fireEvent.change(within(writer).getByLabelText('Words'), { target: { value: 'my left' } });
    fireEvent.click(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Done' }));
    expect(captionTexts()).toEqual(['right', 'under', 'my left']);
    // Picked, it is marked, and its tools show under the chips.
    expect(chips().map((b) => b.classList.contains('is-on'))).toEqual([true, false, false]);
    expect(layerToolbar()).toBeTruthy();
    // They are the Text tab's: not over another's tools, nor over a photo's or a sticker's.
    openSection('Draw on the meme');
    expect(screen.queryByRole('group', { name: 'Words on the meme' })).toBeNull();
  }, 30000);

  it('a blank canvas has popular memes under it: the one picked, there or in Templates, takes its place', () => {
    const blank: EditorTemplate = { id: 'blank', name: 'Blank Canvas', canvasOnly: true, canvasBgColor: '#ffffff', defaultCaptions: [] };
    const row = () => screen.queryByRole('region', { name: 'Or start from a meme' });
    renderEditor(blank);
    const popular = within(row()!).getAllByRole('button').filter((b) => b.textContent !== 'See all');
    expect(popular).toHaveLength(10);
    const name = popular[1].getAttribute('aria-label');
    fireEvent.click(popular[1]);
    expect(canvas.props.template).toMatchObject({ name });
    expect(canvas.props.template?.canvasOnly).toBeFalsy();
    expect(row()).toBeNull();
    cleanup();

    // See all is the Templates sheet, whose pick does the same.
    renderEditor(blank);
    fireEvent.click(within(row()!).getByRole<HTMLButtonElement>('button', { name: 'See all' }));
    fireEvent.click(within(sheet('Templates')).getAllByRole('button', { name: /distracted boyfriend/i })[0]);
    expect(canvas.props.template).toMatchObject({ name: 'Distracted Boyfriend' });
    expect(canvas.props.imageLayers).toEqual([]);
    expect(screen.queryByRole('dialog', { name: 'Templates' })).toBeNull();
    cleanup();

    // With something on it, the row goes.
    renderEditor(blank);
    addTextFromMenu();
    expect(row()).toBeNull();
  }, 30000);

  it('a caption layout keeps its words: no memes to start from under it, and one from Templates goes on it as a photo', async () => {
    renderEditor({ id: 'layout', name: 'Caption Layout', canvasOnly: true, canvasBgColor: '#ffffff', canvasHeader: { enabled: true, bgColor: '#000000', height: 170 }, defaultCaptions: [{ text: 'TOP TEXT', x: 0.5, y: 0.1, isHeaderCaption: true }] });
    expect(screen.queryByRole('region', { name: 'Or start from a meme' })).toBeNull();
    openSection('Photos, videos, stickers and emoji');
    fireEvent.click(within(strip('Media tools')).getByText('Templates'));
    fireEvent.click(within(sheet('Templates')).getAllByRole('button', { name: /distracted boyfriend/i })[0]);
    await waitFor(() => expect(canvas.props.imageLayers).toHaveLength(1));
    expect(canvas.props.template).toMatchObject({ name: 'Caption Layout' });
    expect(captionTexts()).toEqual(['TOP TEXT']);
  }, 30000);

  it('a tab\'s tools stay the same row when one opens its sheet: where it was scrolled to, and the keyboard\'s place', () => {
    renderEditor();
    const row = textStrip();
    const bubble = within(row).getByText('Bubble').closest('button')!;
    bubble.focus();
    fireEvent.click(bubble);
    expect(screen.getByRole('dialog', { name: /bubble/i })).toBeTruthy();
    expect(strip('Text tools')).toBe(row);
    expect(document.activeElement).toBe(bubble);
  }, 30000);

  it('Social Card adds a post and opens its Details under the pill, which also has Look', () => {
    renderEditor();
    fireEvent.click(within(strip('Text tools')).getByText('Social Card'));
    expect(sheet('Social Cards')).toBeTruthy();
    fireEvent.click(within(sheet('Social Cards')).getByRole<HTMLButtonElement>('button', { name: /X card/i }));

    const card = canvas.props.captions.find((c) => c.isTweetCard)!;
    expect(card).toBeTruthy();
    expect(canvas.props.activeLayerId).toBe(card.id);

    fireEvent.click(within(layerToolbar()).getByText('Details'));
    expect(within(layerToolbar()).getByText('Details').closest('button')!.getAttribute('aria-pressed')).toBe('true');
    fireEvent.change(within(sheet('Card details')).getByLabelText('Name'), { target: { value: 'Dhruv' } });
    expect(canvas.props.captions.find((c) => c.id === card.id)!.tweetName).toBe('Dhruv');

    fireEvent.click(within(layerToolbar()).getByText('Look'));
    expect(sheet('Card look')).toBeTruthy();

    // Details sheet heading shows the respective card on the canvas.
    fireEvent.click(within(layerToolbar()).getByText('Details'));
    expect(within(sheet('Card details')).getByRole('heading', { name: 'X post' })).toBeTruthy();

    // Adding another social card from Text > Social Card puts that card on the meme.
    act(() => canvas.props.onSelectLayer(null));
    fireEvent.click(within(strip('Text tools')).getByText('Social Card'));
    expect(sheet('Social Cards')).toBeTruthy();
    fireEvent.click(within(sheet('Social Cards')).getByRole<HTMLButtonElement>('button', { name: /WhatsApp card/i }));
    const waCard = canvas.props.captions.find((c) => c.isWhatsAppCard)!;
    expect(waCard).toBeTruthy();
    fireEvent.click(within(layerToolbar()).getByText('Details'));
    expect(within(sheet('Card details')).getByRole('heading', { name: 'WhatsApp' })).toBeTruthy();
  }, 30000);

  it('Media adds stickers and emoji from its strip; Templates opens the picker', () => {
    renderEditor();
    openSection('Photos, videos, stickers and emoji');
    fireEvent.click(within(strip('Media tools')).getByText('Emoji'));
    fireEvent.click(screen.getByTitle('Laugh Cry'));
    expect(canvas.props.stickers).toHaveLength(1);
    // The new sticker is selected, so its tools pill sits where the strip was; deselecting brings it back.
    expect(layerToolbar()).toBeTruthy();
    expect(screen.queryByRole('toolbar', { name: 'Media tools' })).toBeNull();
    act(() => canvas.props.onSelectLayer(null));
    expect(screen.queryByRole('toolbar', { name: 'Layer tools' })).toBeNull();
    expect(within(strip('Media tools')).getByLabelText('Photo').getAttribute('type')).toBe('file');
  }, 30000);

  it('the Media pickers open full height over the meme, and close after a pick', () => {
    renderEditor();
    openSection('Photos, videos, stickers and emoji');
    const tool = (name: string) => within(strip('Media tools')).getByText(name).closest('button')!;

    // Stickers: a shelf per category; See all shows one as a grid, with a way back; a search
    // looks through all of them, then a pick adds it and closes.
    fireEvent.click(tool('Stickers'));
    const stickers = sheet('Stickers');
    expect(screen.queryByRole('toolbar', { name: 'Media tools' })).toBeNull();
    expect(document.querySelector('.bottom-sheet-panel')).toBeNull();
    expect(within(stickers).getByRole('region', { name: 'Bubbles' })).toBeTruthy();
    expect(within(stickers).queryByRole('toolbar', { name: 'Stickers categories' })).toBeNull();
    fireEvent.click(within(stickers).getByRole<HTMLButtonElement>('button', { name: 'See all bubbles' }));
    expect(within(stickers).queryByRole('region', { name: 'Memes' })).toBeNull();
    fireEvent.click(within(stickers).getByText('All stickers'));
    expect(within(stickers).getByRole('region', { name: 'Memes' })).toBeTruthy();
    fireEvent.change(within(stickers).getByLabelText('Search stickers'), { target: { value: 'doge' } });
    fireEvent.click(within(stickers).getAllByRole('button', { name: /doge/i })[0]);
    expect(canvas.props.stickers).toHaveLength(1);
    expect(canvas.props.stickers[0].url).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: 'Stickers' })).toBeNull();
    act(() => canvas.props.onSelectLayer(null));
    expect(strip('Media tools')).toBeTruthy();

    // Each closes from its own button, back to the strip.
    fireEvent.click(tool('Emoji'));
    expect(sheet('Emoji')).toBeTruthy();
    fireEvent.click(within(sheet('Emoji')).getByLabelText('Close emoji'));
    expect(screen.queryByRole('dialog', { name: 'Emoji' })).toBeNull();
    expect(strip('Media tools')).toBeTruthy();

    // Templates adds the template's picture as a photo layer.
    fireEvent.click(tool('Templates'));
    const templates = sheet('Templates');
    fireEvent.click(within(templates).getAllByRole('button', { name: /distracted boyfriend/i })[0]);
    expect(canvas.props.imageLayers).toHaveLength(1);
    expect(screen.queryByRole('dialog', { name: 'Templates' })).toBeNull();
  }, 60000);

  it('Templates opens full height with Explore-style shelves, search and its own close', () => {
    renderEditor();
    openSection('Photos, videos, stickers and emoji');
    fireEvent.click(within(strip('Media tools')).getByText('Templates').closest('button')!);
    const templates = sheet('Templates');
    // Over the meme, without the strip; trending leads with memes, not social post cards.
    expect(screen.queryByRole('toolbar', { name: 'Media tools' })).toBeNull();
    const trending = within(templates).getByRole('region', { name: 'Trending now' });
    expect(within(trending).getAllByRole('button', { name: /^Star / })).toHaveLength(10);
    expect(within(trending).queryByRole('button', { name: /Post Card/ })).toBeNull();

    // A shelf's See all shows that category as a grid, with a way back.
    fireEvent.click(within(templates).getByRole<HTMLButtonElement>('button', { name: 'See all reactions' }));
    const chips = within(templates).getByRole('toolbar', { name: 'Templates categories' });
    expect(within(chips).getByRole<HTMLButtonElement>('button', { name: /^Reactions/ }).getAttribute('aria-pressed')).toBe('true');
    expect(within(templates).queryByRole('region', { name: 'Trending now' })).toBeNull();
    fireEvent.click(within(templates).getByText('All templates'));
    expect(within(templates).getByRole('region', { name: 'Trending now' })).toBeTruthy();

    // A star is remembered, for the home screen and Explore too.
    const starBtn = within(within(templates).getByRole('region', { name: 'Trending now' })).getAllByRole('button', { name: /^Star / })[0];
    fireEvent.click(starBtn);
    expect(starBtn.getAttribute('aria-pressed')).toBe('true');
    expect(JSON.parse(localStorage.getItem('meme_favorite_templates') ?? 'null')).toHaveLength(1);
    fireEvent.click(starBtn);
    expect(JSON.parse(localStorage.getItem('meme_favorite_templates') ?? 'null')).toHaveLength(0);

    fireEvent.change(within(templates).getByLabelText('Search templates'), { target: { value: 'zzqx' } });
    expect(within(templates).getByText('Nothing matches “zzqx”')).toBeTruthy();
    fireEvent.click(within(templates).getByText('Clear search'));
    expect(within(templates).getByRole('region', { name: 'Trending now' })).toBeTruthy();

    fireEvent.click(within(templates).getByLabelText('Close templates'));
    expect(screen.queryByRole('dialog', { name: 'Templates' })).toBeNull();
    expect(strip('Media tools')).toBeTruthy();
  }, 30000);

  it('Text: Bubble opens styles, and picking one adds a speech bubble; Remove removes it from canvas', () => {
    renderEditor();
    fireEvent.click(within(textStrip()).getByText('Bubble'));
    expect(canvas.props.captions.some((c) => c.bubbleStyle)).toBe(false);
    // The styles dock under the Text strip; Remove button is visible but disabled before adding a bubble.
    const bubbles = sheet('Bubbles');
    expect(document.querySelector('.bottom-sheet-panel')).toBeNull();
    const removeBtn = within(bubbles).getByRole<HTMLButtonElement>('button', { name: 'Remove' });
    expect(removeBtn.disabled).toBe(true);

    // Picking one adds the new bubble with that style; Remove button becomes enabled.
    fireEvent.click(within(bubbles).getByText('WhatsApp Sent').closest('button')!);
    expect(canvas.props.captions.some((c) => c.bubbleStyle === 'whatsapp-send')).toBe(true);
    expect(removeBtn.disabled).toBe(false);

    // Clicking Remove removes the bubble from the canvas, and Remove button returns to disabled.
    fireEvent.click(removeBtn);
    expect(canvas.props.captions.some((c) => c.bubbleStyle === 'whatsapp-send')).toBe(false);
    expect(removeBtn.disabled).toBe(true);
  }, 30000);

  it('a sticker saved with its square as the number 1 opens with 1:1 picked', () => {
    // My Studio opens a saved sticker in the full editor with the size it was saved with.
    renderEditor({ ...TEMPLATE, aspectRatio: 1 } as unknown as EditorTemplate);
    const bar = screen.getByRole('radiogroup', { name: 'Aspect ratio' });
    expect(within(bar).getByRole('radio', { name: '1:1' }).getAttribute('aria-checked')).toBe('true');
  });

  it('a short canvas has its shape in the bar above it, a tall one in the top bar size menu', () => {
    renderEditor();
    const bar = screen.getByRole('radiogroup', { name: 'Aspect ratio' });
    expect(within(bar).getAllByRole('radio').map((r) => r.textContent)).toEqual(['Original', '1:1', '4:5', '9:16', '16:9']);
    expect(within(bar).getByRole('radio', { name: 'Original' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.queryByRole('button', { name: /^Canvas size/ })).toBeNull();

    fireEvent.click(within(bar).getByRole('radio', { name: '9:16' }));
    expect(canvas.props.aspectRatio).toBe('9:16');
    expect(screen.queryByRole('radiogroup', { name: 'Aspect ratio' })).toBeNull();
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Canvas size: Reels & TikTok' }));
    const menu = screen.getByRole('menu', { name: 'Canvas size' });
    const items = within(menu).getAllByRole('menuitemradio');
    expect(items.map((i) => i.querySelector('.ui-size-menu-name')!.textContent)).toEqual(['Original', 'Facebook', 'Instagram', 'Reels & TikTok', 'YouTube']);
    expect(items[3].getAttribute('aria-checked')).toBe('true');

    fireEvent.click(items[1]);
    expect(canvas.props.aspectRatio).toBe('1:1');
    expect(screen.queryByRole('menu', { name: 'Canvas size' })).toBeNull();
    expect(screen.getByRole('radiogroup', { name: 'Aspect ratio' })).toBeTruthy();
  });

  it('opens new text in the writing mode, NEW TEXT selected, and styles it as you type', () => {
    renderEditor();
    addTextFromMenu();
    const writer = screen.getByRole('dialog', { name: 'Write text' });
    // In the app's orange, the image editor's; a maker's is in its own colour (below).
    expect(writer.getAttribute('data-maker')).toBe('image');
    const words = within(writer).getByLabelText<HTMLTextAreaElement>('Words');
    expect(words.value).toBe('NEW TEXT');
    expect([words.selectionStart, words.selectionEnd]).toEqual([0, 8]);

    fireEvent.change(words, { target: { value: 'When the code works' } });
    const added = () => canvas.props.captions[canvas.props.captions.length - 1];
    expect(added().text).toBe('When the code works');
    // Each tool opens its panel where the keyboard was; Keyboard brings the words back.
    fireEvent.click(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Colour' }));
    fireEvent.click(within(writer).getByLabelText('Colour #ffd60a'));
    expect(added().color).toBe('#ffd60a');
    fireEvent.click(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Fonts' }));
    expect(within(writer).queryByLabelText('Colour #ffd60a')).toBeNull();
    fireEvent.click(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Bangers' }));
    expect(added().fontFamily).toContain('Bangers');
    fireEvent.click(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Box' }));
    fireEvent.click(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Black box' }));
    expect(added().bgColor).toBe('black');
    fireEvent.click(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Outline and shadow' }));
    fireEvent.click(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Outline #ffe600' }));
    expect(added().stroke).toBe('#ffe600');
    fireEvent.click(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Effects' }));
    fireEvent.click(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Arch' }));
    expect(added().effect).toBe('arch');
    fireEvent.keyDown(within(writer).getByRole('slider', { name: 'Text size' }), { key: 'ArrowUp' });
    expect(added().fontSize).toBeGreaterThan(50);
    fireEvent.click(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Keyboard' }));
    expect(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Keyboard' }).getAttribute('aria-pressed')).toBe('true');
    // Style: bold, italic, underline, alignment and spacing.
    fireEvent.click(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Style' }));
    fireEvent.click(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Italic' }));
    expect(added().italic).toBe(true);
    fireEvent.click(within(writer).getByRole('radio', { name: 'Align right' }));
    expect(added().align).toBe('right');
    // Colour has gradients (behind its Gradient switch) and opacity; Outline has the shadow, a
    // colour turning it on; Box more colours.
    fireEvent.click(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Colour' }));
    expect(within(writer).queryByRole('button', { name: 'Ocean gradient' })).toBeNull();
    fireEvent.click(within(writer).getByRole('radio', { name: 'Gradient' }));
    fireEvent.click(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Ocean gradient' }));
    expect(added().gradient).toEqual(['#00c6ff', '#0072ff']);
    fireEvent.click(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Outline and shadow' }));
    expect(within(writer).queryByLabelText('Size')).toBeNull();
    fireEvent.click(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Shadow #0a84ff' }));
    expect(added()).toMatchObject({ shadowColor: '#0a84ff', shadowSize: 8 });
    fireEvent.change(within(writer).getByLabelText('Size'), { target: { value: '10' } });
    expect(added().shadowSize).toBe(10);
    fireEvent.click(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Box' }));
    fireEvent.click(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Box #0a84ff' }));
    expect(added().bgColor).toBe('#0a84ff');
    expect(within(writer).getByRole<HTMLButtonElement>('button', { name: 'No box' }).getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog', { name: 'Write text' })).toBeNull();
    expect(added().text).toBe('When the code works');
  });

  it('switches the writing mode to Fonts when the phone puts its keyboard away', () => {
    // A phone's keyboard, as the visual viewport shrinking under it.
    const viewport = Object.assign(new EventTarget(), { height: window.innerHeight, offsetTop: 0 });
    Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true });
    const keyboardTo = (px: number) => act(() => {
      viewport.height = window.innerHeight - px;
      viewport.dispatchEvent(new Event('resize'));
    });
    try {
      renderEditor();
      addTextFromMenu();
      const writer = screen.getByRole('dialog', { name: 'Write text' });
      const pressed = (name: string) => within(writer).getByRole<HTMLButtonElement>('button', { name }).getAttribute('aria-pressed');
      keyboardTo(300);
      expect(pressed('Keyboard')).toBe('true');
      keyboardTo(0);
      expect(pressed('Fonts')).toBe('true');
      expect(within(writer).getByRole('group', { name: 'Fonts' })).toBeDefined();
      expect(document.activeElement).not.toBe(within(writer).getByLabelText<HTMLTextAreaElement>('Words'));
      // A tap on the words brings the keyboard back.
      fireEvent.focus(within(writer).getByLabelText<HTMLTextAreaElement>('Words'));
      expect(pressed('Keyboard')).toBe('true');
    } finally {
      delete (window as { visualViewport?: unknown }).visualViewport;
    }
  });

  it('opens a caption in the writing mode from Edit, and removes it when its words are cleared', () => {
    renderEditor();
    addTextFromMenu();
    fireEvent.change(screen.getByLabelText<HTMLTextAreaElement>('Words'), { target: { value: 'Hello' } });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Write text' })).toBeNull();
    const count = canvas.props.captions.length;

    fireEvent.click(pill('Edit'));
    const words = within(screen.getByRole('dialog', { name: 'Write text' })).getByLabelText<HTMLTextAreaElement>('Words');
    // An existing caption opens with the cursor at the end, not selected.
    expect([words.selectionStart, words.selectionEnd]).toEqual([5, 5]);
    fireEvent.change(words, { target: { value: '   ' } });
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Write text' })).getByRole<HTMLButtonElement>('button', { name: 'Done' }));
    expect(canvas.props.captions.length).toBe(count - 1);
  });

  it('gives a selected caption a pill of Edit, Bubble, Layers and Delete', () => {
    renderEditor();
    addTextFromMenu();
    fireEvent.keyDown(window, { key: 'Escape' });
    // Edit (the writing mode, where every text tool is), Bubble, then Layers and Delete, as every layer's pill.
    expect([...layerToolbar().querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Edit', 'Bubble', 'Layers', 'Delete']);
    expect(within(layerToolbar()).queryByRole('button', { name: 'Fonts' })).toBeNull();

    // Edit opens the writer, its tools there.
    fireEvent.click(pill('Edit'));
    const writer = screen.getByRole('dialog', { name: 'Write text' });
    expect(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Fonts' })).toBeTruthy();
    fireEvent.click(within(writer).getByRole<HTMLButtonElement>('button', { name: 'Done' }));

    // There's no Done: a tap off the text deselects it, the dock's tools back.
    act(() => canvas.props.onSelectLayer(canvas.props.captions[2].id));
    act(() => canvas.props.onSelectLayer(null));
    expect(screen.queryByLabelText('Layer tools')).toBeNull();
    expect(bar()).toBeTruthy();
  }, 30000);

  it('Bubble on a text’s pill turns it into a speech bubble, and Remove turns it back, its words kept', () => {
    renderEditor();
    addTextFromMenu();
    fireEvent.keyDown(window, { key: 'Escape' });
    const count = canvas.props.captions.length;
    const text = () => canvas.props.captions[2];
    fireEvent.click(pill('Bubble'));
    const bubbles = sheet('Bubbles');
    fireEvent.click(within(bubbles).getByText('WhatsApp Sent').closest('button')!);
    expect(text()).toMatchObject({ text: 'NEW TEXT', bubbleStyle: 'whatsapp-send' });
    expect(canvas.props.captions).toHaveLength(count);
    // Remove: plain meme text again, not deleted.
    fireEvent.click(within(bubbles).getByRole<HTMLButtonElement>('button', { name: 'Remove' }));
    expect(canvas.props.captions).toHaveLength(count);
    expect(text().bubbleStyle).toBeUndefined();
    expect(text()).toMatchObject({ text: 'NEW TEXT', color: '#ffffff', stroke: '#000000' });
  }, 30000);

  it('deleting a caption from its pill with its sheet open closes the sheet, back to the dock; Layers stays', () => {
    renderEditor();
    addTextFromMenu();
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(pill('Bubble'));
    expect(sheet('Bubbles')).toBeTruthy();
    fireEvent.click(pill('Delete'));
    expect(canvas.props.captions).toHaveLength(2);
    expect(screen.queryByRole('dialog', { name: 'Bubbles' })).toBeNull();
    expect(screen.queryByRole('dialog', { name: 'Text' })).toBeNull();
    expect(bar()).toBeTruthy();

    // The list of layers is there for the next one.
    act(() => canvas.props.onSelectLayer(canvas.props.captions[0].id));
    fireEvent.click(pill('Layers'));
    fireEvent.click(pill('Delete'));
    expect(canvas.props.captions).toHaveLength(1);
    expect(sheet('Layers')).toBeTruthy();
  }, 30000);

  it('a locked layer has Unlock in its pill, and Delete says why it stays', () => {
    renderEditor();
    act(() => canvas.props.onSelectLayer(canvas.props.captions[0].id));
    fireEvent.click(pill('Layers'));
    fireEvent.click(within(sheet('Layers')).getAllByRole('button', { name: /^Lock / }).at(-1)!);
    fireEvent.keyDown(window, { key: 'Escape' });
    const locked = canvas.props.captions.find((c) => c.locked)!;
    act(() => canvas.props.onSelectLayer(locked.id));
    fireEvent.keyDown(document.body, { key: 'Delete' });
    expect(canvas.props.captions).toHaveLength(2);
    expect(screen.getByText('This layer is locked. Unlock it to change it.')).toBeTruthy();
    fireEvent.click(pill('Unlock'));
    expect(canvas.props.captions.some((c) => c.locked)).toBe(false);
    fireEvent.keyDown(document.body, { key: 'Delete' });
    expect(canvas.props.captions).toHaveLength(1);
  }, 30000);

  it('Layers on the floating toolbar lists every layer, top first; select, reorder, hide and lock', () => {
    renderEditor();
    addTextFromMenu();
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(pill('Layers'));
    const panel = sheet('Layers');
    const rows = () => within(screen.getByRole('list', { name: 'Layers' })).getAllByRole('listitem').map((li) => li.querySelector('.ie-layer-pick')!.textContent);
    expect(rows()).toEqual(['NEW TEXT', 'BOTTOM TEXT', 'TOP TEXT']);

    fireEvent.click(within(panel).getByLabelText('Send NEW TEXT backward'));
    expect(rows()).toEqual(['BOTTOM TEXT', 'NEW TEXT', 'TOP TEXT']);

    fireEvent.click(within(panel).getByLabelText('Hide TOP TEXT'));
    expect(canvas.props.captions.find((c) => c.text === 'TOP TEXT')!.hidden).toBe(true);
    fireEvent.click(within(panel).getByLabelText('Lock BOTTOM TEXT'));
    expect(canvas.props.captions.find((c) => c.text === 'BOTTOM TEXT')!.locked).toBe(true);

    fireEvent.click(within(panel).getByText('TOP TEXT'));
    expect(canvas.props.activeLayerId).toBe(canvas.props.captions.find((c) => c.text === 'TOP TEXT')!.id);
  }, 30000);

  it('Layers: a shape sits among the layers and moves under and over them', () => {
    renderEditor();
    act(() => canvas.props.onAddDrawing({ id: 'pen-a', type: 'pen', color: '#fff', size: 4, points: [{ x: 0, y: 0 }] }));
    act(() => canvas.props.onAddDrawing({ id: 'shape-a', type: 'shape', shape: 'arrow', color: '#fff', size: 4, points: [{ x: 0, y: 0 }, { x: 40, y: 0 }] }));
    act(() => canvas.props.onSelectLayer(canvas.props.captions[0].id));
    fireEvent.click(pill('Layers'));
    const panel = sheet('Layers');
    const rows = () => within(screen.getByRole('list', { name: 'Layers' })).getAllByRole('listitem').map((li) => li.querySelector('.ie-layer-pick')!.textContent);
    const arrow = () => canvas.props.drawings.find((d) => d.id === 'shape-a')!;
    // New, it is over every layer, so it can't go further up.
    expect(rows()).toEqual(['Arrow', 'BOTTOM TEXT', 'TOP TEXT']);
    expect(within(panel).getByLabelText<HTMLButtonElement>('Bring Arrow forward').disabled).toBe(true);

    fireEvent.click(within(panel).getByLabelText('Send Arrow backward'));
    expect(rows()).toEqual(['BOTTOM TEXT', 'Arrow', 'TOP TEXT']);
    const [top, bottom] = canvas.props.captions;
    expect(arrow().zIndex).toBeGreaterThan(top.zIndex!);
    expect(arrow().zIndex).toBeLessThan(bottom.zIndex!);
    fireEvent.click(within(panel).getByLabelText('Send Arrow backward'));
    expect(rows()).toEqual(['BOTTOM TEXT', 'TOP TEXT', 'Arrow']);
    expect(arrow().zIndex).toBeLessThan(canvas.props.captions[0].zIndex!);
    // The freehand stroke stays where it was in the drawings.
    expect(canvas.props.drawings.map((d) => d.id)).toEqual(['pen-a', 'shape-a']);

    // Back to the top: over every layer again, with no number.
    fireEvent.click(within(panel).getByLabelText('Bring Arrow forward'));
    fireEvent.click(within(panel).getByLabelText('Bring Arrow forward'));
    expect(rows()).toEqual(['Arrow', 'BOTTOM TEXT', 'TOP TEXT']);
    expect(arrow().zIndex).toBeUndefined();
  }, 30000);

  it('Layers: Select picks several to group, ungroup or delete; shapes are listed but not picked', () => {
    renderEditor();
    act(() => canvas.props.onAddDrawing({ id: 'shape-a', type: 'shape', shape: 'arrow', color: '#fff', size: 4, points: [{ x: 0, y: 0 }, { x: 40, y: 0 }] }));
    act(() => canvas.props.onSelectLayer(canvas.props.captions[0].id));
    fireEvent.click(pill('Layers'));
    const layersList = screen.getByRole('list', { name: 'Layers' });
    expect(within(layersList).getByText('Arrow')).toBeTruthy();
    fireEvent.click(within(layersList).getByLabelText('Hide Arrow'));
    expect(canvas.props.drawings[0].hidden).toBe(true);

    fireEvent.click(within(sheet('Layers')).getByRole<HTMLButtonElement>('button', { name: 'Select' }));
    const list = screen.getByRole('list', { name: 'Layers' });
    expect(within(list).queryByText('Arrow')).toBeNull();
    fireEvent.click(within(list).getByText('TOP TEXT'));
    fireEvent.click(within(list).getByText('BOTTOM TEXT'));
    const bar = screen.getByRole('group', { name: 'Arrange chosen layers' });
    expect(within(bar).getByText('2 chosen')).toBeTruthy();
    // Spreading out needs three.
    expect(within(bar).getByLabelText<HTMLButtonElement>('Spread out across').disabled).toBe(true);
    fireEvent.click(within(bar).getByText('Group'));
    const [top, bottom] = canvas.props.captions;
    expect(top.groupId).toBeTruthy();
    expect(bottom.groupId).toBe(top.groupId);
    fireEvent.click(within(bar).getByText('Ungroup'));
    expect(canvas.props.captions.every((c) => !c.groupId)).toBe(true);
    fireEvent.click(within(bar).getByText('Delete'));
    expect(canvas.props.captions).toHaveLength(0);
    fireEvent.click(undoButton());
    expect(canvas.props.captions).toHaveLength(2);
  }, 30000);

  it('renames a layer from the Layers sheet, and undo restores its automatic name', async () => {
    renderEditor();
    act(() => canvas.props.onSelectLayer(canvas.props.captions[0].id));
    fireEvent.click(pill('Layers'));
    const panel = sheet('Layers');
    const rows = () => within(screen.getByRole('list', { name: 'Layers' })).getAllByRole('listitem').map((li) => li.querySelector('.ie-layer-pick')!.textContent);
    expect(rows()).toContain('TOP TEXT');

    fireEvent.click(within(panel).getByLabelText('Rename TOP TEXT'));
    const input = within(panel).getByLabelText<HTMLInputElement>('New name for TOP TEXT');
    expect(input.value).toBe('TOP TEXT');

    fireEvent.change(input, { target: { value: 'Punchline' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(rows()).toContain('Punchline');
    expect(rows()).not.toContain('TOP TEXT');

    await vi.waitFor(() => expect(undoButton().disabled).toBe(false), { timeout: 2000 });
    fireEvent.click(undoButton());

    expect(rows()).toContain('TOP TEXT');
    expect(rows()).not.toContain('Punchline');
  }, 30000);

  it('pressing ? opens the sheet on Shortcuts and shows keyboard shortcuts', () => {
    renderEditor();
    fireEvent.keyDown(document, { key: '?' });
    const panel = sheet('History & saved');
    expect(within(panel).getByText('Undo')).toBeTruthy();
    expect(within(panel).getByText('Duplicate the selected layer')).toBeTruthy();
  });

  it('Text: saved styles put on another caption', () => {
    renderEditor();
    openTextSheet();
    const panel = () => sheet('Text');
    expect(within(panel()).queryByRole('switch', { name: 'Shrink to fit' })).toBeNull();
    fireEvent.click(within(panel()).getByRole<HTMLButtonElement>('button', { name: 'Italic' }));
    fireEvent.click(within(panel()).getByText('Save this style'));
    expect(within(panel()).getByLabelText('Use saved style 1')).toBeTruthy();
    fireEvent.click(within(within(panel()).getByRole('group', { name: 'Captions' })).getByText('BOTTOM TEXT'));
    fireEvent.click(within(panel()).getByLabelText('Use saved style 1'));
    expect(canvas.props.captions[1]).toMatchObject({ italic: true, text: 'BOTTOM TEXT' });
    fireEvent.click(within(panel()).getByLabelText('Remove saved style 1'));
    expect(within(panel()).queryByLabelText('Use saved style 1')).toBeNull();
  }, 30000);

  it('History lists the steps and jumps back and forward to any of them', () => {
    renderEditor();
    act(() => canvas.props.onAddDrawing({ points: [0, 0, 10, 10], color: '#fff', size: 4, tool: 'brush' }));
    addTextFromMenu();
    openSection('Canvas colour, bands and watermark');
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'History' }));
    const steps = () => within(screen.getByRole('list', { name: 'History' })).getAllByRole('button').map((b) => b.textContent);
    expect(steps()).toEqual(['Added textNow', 'Added drawing', 'Start']);
    fireEvent.click(within(screen.getByRole('list', { name: 'History' })).getByText('Start'));
    expect(canvas.props.drawings).toHaveLength(0);
    expect(canvas.props.captions).toHaveLength(2);
    fireEvent.click(within(screen.getByRole('list', { name: 'History' })).getByText('Added text'));
    expect(canvas.props.captions).toHaveLength(3);
    expect(canvas.props.drawings).toHaveLength(1);
    fireEvent.click(within(sheet('History & saved')).getByRole('radio', { name: 'My memes' }));
    expect(within(sheet('History & saved')).getByText('Save project')).toBeTruthy();
  }, 30000);

  it('the outline stays on whatever the text colour, and its colour can be picked', () => {
    renderEditor();
    openTextSheet();
    const panel = () => sheet('Text');
    act(() => canvas.props.onUpdateCaptionBounds(canvas.props.captions[0].id, { stroke: 'transparent' }));
    fireEvent.click(within(within(panel()).getByRole('radiogroup', { name: 'Outline colour' })).getByRole('radio', { name: '#000000' }));
    expect(canvas.props.captions[0].stroke).toBe('#000000');
    fireEvent.click(within(within(panel()).getByRole('radiogroup', { name: 'Text colour' })).getAllByRole('radio')[1]);
    // A coloured caption keeps its outline (it used to switch off).
    expect(canvas.props.captions[0].stroke).not.toBe('transparent');
    fireEvent.click(within(panel()).getByRole('radio', { name: '#ff2a5f' }));
    expect(canvas.props.captions[0].stroke).toBe('#ff2a5f');
  }, 30000);

  it('edits the selected caption from the Text sheet', () => {
    renderEditor();
    openTextSheet();
    const panel = sheet('Text');
    expect(strip('Text tools')).toBeTruthy();
    fireEvent.change(within(panel).getByLabelText('Caption text'), { target: { value: 'ME AT 3AM' } });
    expect(captionTexts()[0]).toBe('ME AT 3AM');
    fireEvent.click(within(panel).getByRole<HTMLButtonElement>('button', { name: 'Italic' }));
    expect(canvas.props.captions[0].italic).toBe(true);
    fireEvent.click(within(within(panel).getByRole('radiogroup', { name: 'Outline colour' })).getByRole('radio', { name: 'None' }));
    expect(canvas.props.captions[0].stroke).toBe('transparent');
    fireEvent.click(within(panel).getByText('BOTTOM TEXT'));
    expect(canvas.props.activeLayerId).toBe(canvas.props.captions[1].id);
  }, 30000);

  it('Filters adds warmth, sharpen and vignette for the photo', () => {
    renderEditor();
    openSection('AI tools and photo filters');
    fireEvent.click(within(screen.getByRole('toolbar', { name: 'AI and filter tools' })).getByText('Filters'));
    const panel = sheet('Filters');
    // The adjustments are on the Adjust tab; Presets shows first.
    expect(within(panel).queryByLabelText('Warmth')).toBeNull();
    expect(within(panel).queryByRole('radiogroup', { name: 'Apply to' })).toBeNull();
    fireEvent.click(within(panel).getByRole('tab', { name: 'Adjust' }));
    expect(within(panel).getByRole('tab', { name: 'Adjust' }).getAttribute('aria-selected')).toBe('true');
    expect(Number(within(panel).getByLabelText<HTMLInputElement>('Warmth').value)).toBe(0);
    fireEvent.change(within(panel).getByLabelText('Warmth'), { target: { value: '40' } });
    fireEvent.change(within(panel).getByLabelText('Vignette'), { target: { value: '60' } });
    expect(canvas.props.imageFilters).toMatchObject({ warmth: 40, vignette: 60 });
    expect(within(sheet('Filters')).queryByLabelText('Background blur')).toBeNull();
  }, 30000);

  it('applies a filter preset from AI/Filters, resets it, and adds the top band from Canvas', () => {
    renderEditor();
    openSection('AI tools and photo filters');
    fireEvent.click(within(screen.getByRole('toolbar', { name: 'AI and filter tools' })).getByText('Filters'));
    const deepFry = within(sheet('Filters')).getByText('Deep Fried 🔥').closest('button')!;
    expect(deepFry.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(deepFry);
    expect(within(sheet('Filters')).getByText('Deep Fried 🔥').closest('button')!.getAttribute('aria-pressed')).toBe('true');
    // Reset goes back to the untouched photo.
    fireEvent.click(within(sheet('Filters')).getByRole<HTMLButtonElement>('button', { name: 'Reset' }));
    expect(within(sheet('Filters')).getByText('Original').closest('button')!.getAttribute('aria-pressed')).toBe('true');
    expect(within(sheet('Filters')).getByRole<HTMLButtonElement>('button', { name: 'Reset' }).disabled).toBe(true);
    closeSheet();
    openSection('Canvas colour, bands and watermark');
    fireEvent.click(within(canvasStrip()).getByText('Bars'));
    expect(canvas.props.canvasHeader.enabled).toBe(true);
  }, 30000);

  it('Draw shows Brush, Glow and Marker; a brush opens its settings and drawing stays on until Draw is tapped again', () => {
    renderEditor();
    openSection('Draw on the meme');
    const strip = screen.getByRole('toolbar', { name: 'Draw tools' });
    expect(within(strip).getAllByRole('button').map((b) => b.textContent)).toEqual(['Brush', 'Glow', 'Marker', 'Eraser', 'Shapes']);
    expect(canvas.props.isDrawingMode).toBe(false);

    fireEvent.click(within(strip).getByText('Marker'));
    expect(canvas.props.drawTool).toBe('highlighter');
    expect(canvas.props.isDrawingMode).toBe(true);
    const settings = sheet('Marker');
    expect(within(settings).getByLabelText('Brush colour')).toBeTruthy();
    expect(within(settings).getByLabelText('Brush size')).toBeTruthy();
    expect(within(settings).getByText('Clear drawing')).toBeTruthy();

    // Switching brush from the strip above the open settings.
    fireEvent.click(within(screen.getByRole('toolbar', { name: 'Draw tools' })).getByText('Glow'));
    expect(sheet('Glow')).toBeTruthy();
    closeSheet();
    expect(canvas.props.isDrawingMode).toBe(true);
    expect(within(bar()).getByTitle('Draw on the meme').getAttribute('aria-pressed')).toBe('true');
    // With its settings closed the brush still draws, so its button stays on, marked live.
    const drawTools = () => screen.getByRole('toolbar', { name: 'Draw tools' });
    const glow = within(drawTools()).getByText('Glow').closest('button')!;
    expect(glow.getAttribute('aria-pressed')).toBe('true');
    expect(glow.classList.contains('is-live')).toBe(true);
    expect(within(drawTools()).getByText('Brush').closest('button')!.getAttribute('aria-pressed')).toBe('false');
    // Clicking the active button while its settings are closed makes it inactive without opening the sheet.
    fireEvent.click(glow);
    expect(glow.getAttribute('aria-pressed')).toBe('false');
    expect(canvas.props.isDrawingMode).toBe(false);
    expect(screen.queryByRole('dialog', { name: 'Glow' })).toBeNull();
    // Clicking it again from inactive state turns it on and opens its settings.
    fireEvent.click(glow);
    expect(sheet('Glow')).toBeTruthy();
    closeSheet();

    openSection('Draw on the meme');
    expect(canvas.props.isDrawingMode).toBe(false);
    expect(screen.getByRole('toolbar', { name: 'Draw tools' })).toBeTruthy();
  }, 30000);

  it('with the Draw tab open and no tool live, tapping a layer shows its pill; with a brush live it does not', () => {
    renderEditor();
    openSection('Draw on the meme');
    expect(canvas.props.isDrawingMode).toBe(false);
    act(() => canvas.props.onSelectLayer(canvas.props.captions[0].id));
    expect(pill('Edit')).toBeTruthy();
    act(() => canvas.props.onSelectLayer(null));
    expect(strip('Draw tools')).toBeTruthy();

    fireEvent.click(within(strip('Draw tools')).getByText('Brush'));
    closeSheet();
    act(() => canvas.props.onSelectLayer(canvas.props.captions[0].id));
    expect(screen.queryByLabelText('Layer tools')).toBeNull();
    expect(strip('Draw tools')).toBeTruthy();
  }, 30000);

  it('Shapes (Draw) and Censor (Canvas): their sheets pick the shape or the censor style, and drawing stays on', () => {
    renderEditor();
    openSection('Draw on the meme');
    fireEvent.click(within(strip('Draw tools')).getByText('Shapes'));
    expect(canvas.props.drawTool).toBe('shape');
    expect(canvas.props.isDrawingMode).toBe(true);
    const shapes = sheet('Shapes');
    for (const name of ['Arrow', 'Circle', 'Box', 'Line']) expect(within(shapes).getByText(name)).toBeTruthy();
    expect(within(shapes).queryByRole('switch', { name: 'Fill shape' })).toBeNull();
    fireEvent.click(within(shapes).getByText('Box'));
    expect(within(sheet('Shapes')).getByText('Box').closest('button')!.getAttribute('aria-pressed')).toBe('true');
    expect(within(sheet('Shapes')).getByRole('switch', { name: 'Fill shape' })).toBeTruthy();

    // Censor is on the Canvas tab, and draws while that tab shows; another Canvas sheet stops it.
    fireEvent.click(within(sheet('Shapes')).getByRole<HTMLButtonElement>('button', { name: 'Close Shapes' }));
    openSection('Canvas colour, bands and watermark');
    expect(canvas.props.isDrawingMode).toBe(false);
    fireEvent.click(within(strip('Canvas tools')).getByText('Censor'));
    expect(canvas.props.drawTool).toBe('censor');
    expect(canvas.props.isDrawingMode).toBe(true);
    const censor = sheet('Censor');
    for (const name of ['Blur', 'Pixelate']) expect(within(censor).getByText(name)).toBeTruthy();
    expect(within(censor).queryByText('Black bar')).toBeNull();
    expect(within(censor).getByText('Drag over the part you want to hide.')).toBeTruthy();
    expect(within(censor).getByLabelText('Censor strength')).toBeTruthy();
    fireEvent.click(within(censor).getByText('Pixelate'));
    expect(within(sheet('Censor')).getByLabelText('Censor strength')).toBeTruthy();
    expect(within(sheet('Censor')).getByText('Drag over the part you want to hide.')).toBeTruthy();
    fireEvent.click(within(sheet('Censor')).getByRole<HTMLButtonElement>('button', { name: 'Close Censor' }));
    expect(canvas.props.isDrawingMode).toBe(true);
    // Clicking active Censor button when sheet is closed turns it inactive without opening sheet
    fireEvent.click(within(strip('Canvas tools')).getByText('Censor'));
    expect(canvas.props.drawTool).toBeNull();
    expect(canvas.props.isDrawingMode).toBe(false);
    expect(screen.queryByRole('dialog', { name: 'Censor' })).toBeNull();
    // Clicking it again turns it back on and opens Censor sheet
    fireEvent.click(within(strip('Canvas tools')).getByText('Censor'));
    expect(canvas.props.drawTool).toBe('censor');
    expect(canvas.props.isDrawingMode).toBe(true);
    expect(sheet('Censor')).toBeTruthy();
    fireEvent.click(within(strip('Canvas tools')).getByText('Watermark'));
    expect(canvas.props.isDrawingMode).toBe(false);

    // A dragged-out shape is saved like a stroke, and undo removes it.
    act(() => canvas.props.onAddDrawing({ id: 's', type: 'shape', shape: 'rect', color: '#fff', size: 4, points: [{ x: 0, y: 0 }, { x: 40, y: 40 }] }));
    expect(canvas.props.drawings).toHaveLength(1);
    fireEvent.click(undoButton());
    expect(canvas.props.drawings).toHaveLength(0);
  }, 30000);

  it('a selected shape can be copied, deleted, restyled and moved', () => {
    renderEditor();
    act(() => canvas.props.onAddDrawing({ id: 'arrow-1', type: 'shape', shape: 'arrow', color: '#ffffff', size: 6, points: [{ x: 0, y: 0 }, { x: 80, y: 0 }] }));
    act(() => canvas.props.onSelectLayer('arrow-1'));
    expect(['Style', 'Copy', 'Layers', 'Delete'].every((name) => within(layerToolbar()).queryByText(name))).toBe(true);

    fireEvent.click(within(layerToolbar()).getByText('Copy'));
    expect(canvas.props.drawings).toHaveLength(2);
    expect(canvas.props.drawings[1].points[0]).toEqual({ x: 24, y: 24 });
    expect(canvas.props.activeLayerId).toBe(canvas.props.drawings[1].id);
    fireEvent.click(within(layerToolbar()).getByText('Delete'));
    expect(canvas.props.drawings.map((d) => d.id)).toEqual(['arrow-1']);

    // Style opens the Shapes sheet on the shape: it shows and changes that shape.
    act(() => canvas.props.onSelectLayer('arrow-1'));
    fireEvent.click(within(layerToolbar()).getByText('Style'));
    expect(canvas.props.drawTool).toBe('shape');
    expect(within(sheet('Shapes')).getByText('Arrow').closest('button')!.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(within(sheet('Shapes')).getByText('Box'));
    expect(canvas.props.drawings[0].shape).toBe('rect');

    // Dragging it on the canvas moves it.
    act(() => canvas.props.onUpdateDrawing('arrow-1', { points: [{ x: 10, y: 10 }, { x: 90, y: 10 }] }));
    expect(canvas.props.drawings[0].points[0]).toEqual({ x: 10, y: 10 });
  }, 30000);

  it('clears the drawing from the brush settings', () => {
    renderEditor();
    act(() => canvas.props.onAddDrawing({ points: [0, 0, 10, 10], color: '#fff', size: 4, tool: 'brush' }));
    openSection('Draw on the meme');
    fireEvent.click(within(screen.getByRole('toolbar', { name: 'Draw tools' })).getByText('Brush'));
    fireEvent.click(within(sheet('Brush')).getByText('Clear drawing'));
    expect(canvas.props.drawings).toHaveLength(0);
  }, 30000);

  it('records drawings and clears them', () => {
    renderEditor();
    act(() => canvas.props.onAddDrawing({ points: [0, 0, 10, 10], color: '#fff', size: 4, tool: 'brush' }));
    expect(canvas.props.drawings).toHaveLength(1);

    fireEvent.click(undoButton());
    expect(canvas.props.drawings).toHaveLength(0);
  }, 30000);

  it('Export opens a sheet with format, quality and size; the choices are remembered', () => {
    const { unmount } = renderEditor();
    fireEvent.click(screen.getByLabelText('Export'));
    const panel = sheet('Export');
    for (const name of ['Download', 'Share', 'Copy', 'Save to Gallery']) expect(within(panel).getByRole<HTMLButtonElement>('button', { name })).toBeTruthy();
    expect(within(panel).queryByLabelText('Quality')).toBeNull();
    expect(within(panel).getByRole('switch', { name: 'Transparent background' })).toBeTruthy();
    fireEvent.click(within(panel).getByRole('radio', { name: 'JPG' }));
    expect(within(sheet('Export')).getByLabelText('Quality')).toBeTruthy();
    // JPG can't be see-through.
    expect(within(sheet('Export')).queryByRole('switch', { name: 'Transparent background' })).toBeNull();
    unmount();
    renderEditor();
    fireEvent.click(screen.getByLabelText('Export'));
    expect(within(sheet('Export')).getByRole('radio', { name: 'JPG' }).getAttribute('aria-checked')).toBe('true');
  }, 30000);

  it('Copy starts the clipboard write inside the tap, with the picture to come (Safari needs that)', () => {
    const items: Record<string, Promise<Blob>>[] = [];
    const write = vi.fn(() => Promise.resolve());
    const hadItem = 'ClipboardItem' in window;
    window.ClipboardItem = class { constructor(data: Record<string, Promise<Blob>>) { items.push(data); } } as unknown as typeof ClipboardItem;
    Object.defineProperty(navigator, 'clipboard', { value: { write }, configurable: true });
    try {
      renderEditor();
      fireEvent.click(screen.getByLabelText('Export'));
      fireEvent.click(within(sheet('Export')).getByRole<HTMLButtonElement>('button', { name: 'Copy' }));
      // Called during the click itself, not after the picture is made.
      expect(write).toHaveBeenCalledTimes(1);
      expect(items[0]['image/png']).toBeInstanceOf(Promise);
      items[0]['image/png'].catch(() => {});
    } finally {
      if (!hadItem) delete (window as { ClipboardItem?: unknown }).ClipboardItem;
      delete (navigator as { clipboard?: unknown }).clipboard;
    }
  }, 30000);

  it('Export offers GIF and MP4 only when something on the meme moves', () => {
    const { unmount } = renderEditor();
    fireEvent.click(screen.getByLabelText('Export'));
    expect(within(sheet('Export')).queryByRole('radio', { name: 'GIF' })).toBeNull();
    unmount();

    canvas.animation = { loopsMs: [1200], pause: () => {}, resume: () => {}, seek: async () => {} };
    const moving = renderEditor();
    fireEvent.click(screen.getByLabelText('Export'));
    // It opens on MP4: a still of it is a choice.
    const panel = sheet('Export');
    expect(within(panel).getByRole('radio', { name: 'MP4' }).getAttribute('aria-checked')).toBe('true');
    // An MP4 runs whole loops for at least three seconds, has no sound, and can't be copied.
    expect(within(panel).getByText(/MP4 · \d+ × \d+ · 3\.6 s · no sound/)).toBeTruthy();
    expect(within(panel).queryByText('Copy')).toBeNull();
    expect(within(panel).queryByRole('button', { name: 'Save to Gallery' })).toBeNull();
    expect(within(panel).queryByRole('switch', { name: 'Transparent background' })).toBeNull();
    fireEvent.click(within(panel).getByRole('radio', { name: 'GIF' }));
    // GIFs have their own size.
    expect(within(sheet('Export')).queryByRole('radiogroup', { name: 'Image width' })).toBeNull();

    // The GIF choice is remembered, but a meme that doesn't move exports a PNG.
    moving.unmount();
    canvas.animation = undefined;
    renderEditor();
    fireEvent.click(screen.getByLabelText('Export'));
    expect(within(sheet('Export')).getByRole('radio', { name: 'PNG' }).getAttribute('aria-checked')).toBe('true');
  }, 30000);

  it('Save to Gallery says so when the meme could not be stored', async () => {
    const onSave = vi.fn(async () => false);
    renderEditor(TEMPLATE, onSave);
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: /Export/ }));
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Save to Gallery' }));
    expect(await screen.findByText(/Couldn't save to My Studio/)).toBeTruthy();
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('Save to Gallery names the meme after the template on the first save', () => {
    const onSave = vi.fn();
    renderEditor(TEMPLATE, onSave);
    fireEvent.click(screen.getByLabelText('Export'));
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Save to Gallery' }));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0]).toMatchObject({
      name: 'Test Template',
      imageUrl: 'data:image/png;base64,STUB',
    });
    expect(onSave.mock.calls[0][0].captions.map((c: { text: string }) => c.text)).toEqual(['TOP TEXT', 'BOTTOM TEXT']);
  }, 30000);

  it('flips the canvas from Canvas Style', () => {
    renderEditor();
    expect(canvas.props.canvasFlipX).toBeFalsy();
    openSection('Canvas colour, bands and watermark');
    fireEvent.click(within(canvasStrip()).getByText('Canvas Style'));
    fireEvent.click(within(sheet('Canvas Style')).getByText('Mirror'));
    expect(canvas.props.canvasFlipX).toBe(true);
    expect(within(sheet('Canvas Style')).getByText('Mirror').closest('button')!.getAttribute('aria-pressed')).toBe('true');
  }, 30000);

  it('Meme Style lays the meme out in a style, its caption kept, and recolours its frame', () => {
    renderEditor();
    openSection('Canvas colour, bands and watermark');
    fireEvent.click(within(canvasStrip()).getByText('Meme Style'));
    const styles = () => screen.getByRole('radiogroup', { name: 'Meme styles' });
    const names = () => within(styles()).getAllByRole('radio').map((b) => b.querySelector('.ms-name')!.textContent);
    expect(names()).toEqual(['Caption', 'Polaroid', 'Classic', 'Black bars', 'Breaking news']);
    fireEvent.click(within(sheet('Meme style')).getByRole<HTMLButtonElement>('button', { name: 'See all' }));
    expect(names()).toEqual(['Caption', 'Polaroid', 'Classic', 'Black bars', 'Breaking news', 'Subtitle', 'Poster']);

    // TOP TEXT, the meme's top line, goes into a white header over a framed picture.
    fireEvent.click(within(styles()).getByRole('radio', { name: /^Caption/ }));
    const styled = () => canvas.props.captions.find((c) => c.styleCaption);
    expect(styled()).toMatchObject({ text: 'TOP TEXT', isHeaderCaption: true, color: '#111111' });
    expect(canvas.props.canvasHeader).toMatchObject({ enabled: true, bgColor: '#ffffff' });
    expect(canvas.props.memeStyle).toEqual({ id: 'caption', color: '#ffffff' });
    expect(within(styles()).getByRole('radio', { name: /^Caption/ }).getAttribute('aria-checked')).toBe('true');
    // A purple frame: the header and the words follow.
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Frame colour' })).getByRole('radio', { name: '#8b5cf6' }));
    expect(canvas.props.memeStyle?.color).toBe('#8b5cf6');
    expect(canvas.props.canvasHeader.bgColor).toBe('#8b5cf6');
    expect(styled()?.color).toBe('#ffffff');

    // Breaking news has no frame colours; the same caption becomes the news bar.
    fireEvent.click(within(styles()).getByRole('radio', { name: /^Breaking news/ }));
    expect(styled()).toMatchObject({ text: 'TOP TEXT', isBreakingNews: true });
    expect(canvas.props.canvasHeader.enabled).toBe(false);
    expect(screen.queryByRole('radiogroup', { name: 'Frame colour' })).toBeNull();
    expect(canvas.props.captions).toHaveLength(2);

    fireEvent.click(within(sheet('Meme style')).getByRole<HTMLButtonElement>('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog', { name: 'Meme style' })).toBeNull();
  }, 30000);

  it('Canvas shows Meme Style, Canvas Style, Bars, Censor and Watermark; each opens its sheet under the strip', () => {
    renderEditor();
    openSection('Canvas colour, bands and watermark');
    expect(within(canvasStrip()).getAllByRole('button').map((b) => b.textContent)).toEqual(['Meme Style', 'Canvas Style', 'Bars', 'Censor', 'Watermark']);

    fireEvent.click(within(canvasStrip()).getByText('Canvas Style'));
    fireEvent.click(within(sheet('Canvas Style')).getByRole('radio', { name: '#000000' }));
    expect(canvas.props.canvasBgColor).toBe('#000000');
    expect(canvasStrip()).toBeTruthy();

    fireEvent.click(within(canvasStrip()).getByText('Watermark'));
    const wm = sheet('Watermark');
    expect(within(wm).getByRole('switch', { name: 'Watermark' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.change(within(wm).getByLabelText('Watermark name'), { target: { value: 'memelord' } });
    expect(within(wm).getByLabelText<HTMLInputElement>('Watermark name').value).toBe('memelord');

    // Bars: the header comes on with the sheet; the footer switches on there, and one
    // colour colours both bands. Tapping Canvas again closes the strip and its sheet (the first tap
    // deselects whatever layer is selected and shows the strip).
    fireEvent.click(within(canvasStrip()).getByText('Bars'));
    expect(within(canvasStrip()).getByText('Bars').closest('button')!.getAttribute('aria-pressed')).toBe('true');
    const bands = sheet('Header & footer');
    expect(within(bands).getByRole('switch', { name: 'Header' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(within(bands).getByRole('switch', { name: 'Footer' }));
    expect(canvas.props.canvasFooter.enabled).toBe(true);
    fireEvent.click(within(within(bands).getByRole('radiogroup', { name: 'Band colour' })).getByRole('radio', { name: '#ff5a36' }));
    expect([canvas.props.canvasHeader.bgColor, canvas.props.canvasFooter.bgColor]).toEqual(['#ff5a36', '#ff5a36']);
    closeSheet();
    if (canvas.props.activeLayerId) openSection('Canvas colour, bands and watermark');
    expect(canvas.props.activeLayerId).toBe(null);
    openSection('Canvas colour, bands and watermark');
    expect(screen.getByRole('toolbar', { name: 'Canvas tools' })).toBeTruthy();
  }, 30000);

  it('Canvas > Color sets a gradient background, and a solid colour replaces it', () => {
    renderEditor();
    openSection('Canvas colour, bands and watermark');
    fireEvent.click(within(canvasStrip()).getByText('Canvas Style'));
    fireEvent.click(within(sheet('Canvas Style')).getByRole('radio', { name: 'Ocean gradient' }));
    expect(canvas.props.canvasBgGradient).toEqual(['#2193b0', '#6dd5ed']);
    fireEvent.click(within(sheet('Canvas Style')).getByRole('radio', { name: '#000000' }));
    expect(canvas.props.canvasBgGradient).toBeNull();
    expect(canvas.props.canvasBgColor).toBe('#000000');
  }, 30000);

  it('Canvas Style > Crop opens the cropper', () => {
    renderEditor();
    openSection('Canvas colour, bands and watermark');
    fireEvent.click(within(canvasStrip()).getByText('Canvas Style'));
    fireEvent.click(within(sheet('Canvas Style')).getByText('Crop'));
    const cropper = screen.getByRole('dialog', { name: 'Crop photo' });
    for (const name of ['Free', '1:1', '4:5', '9:16', '16:9']) expect(within(cropper).getByText(name)).toBeTruthy();
    fireEvent.click(within(cropper).getByRole<HTMLButtonElement>('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog', { name: 'Crop photo' })).toBeNull();
  }, 30000);

  it('AI/Filters shows Filters, Background, AI Caption and Face Swap', () => {
    renderEditor();
    openSection('AI tools and photo filters');
    const strip = screen.getByRole('toolbar', { name: 'AI and filter tools' });
    expect(within(strip).getAllByRole('button').map((b) => b.textContent)).toEqual(['Filters', 'Background', 'AI Caption', 'Face Swap']);
    expect(screen.queryByRole('dialog')).toBeNull();
  }, 30000);

  it('AI Caption: the arrow writes captions, the card alone steps through them, Regenerate goes back', async () => {
    renderEditor();
    openSection('AI tools and photo filters');
    const strip = screen.getByRole('toolbar', { name: 'AI and filter tools' });
    fireEvent.click(within(strip).getByText('AI Caption'));
    const ai = () => sheet('AI Caption');
    expect(within(strip).getByText('AI Caption').closest('button')!.getAttribute('aria-pressed')).toBe('true');
    const kicker = () => ai().querySelector('.ie-ai-caption-kicker')!.textContent;
    const shown = () => ai().querySelector('.ie-ai-caption-text')!.textContent;
    // The meme's AI caption as one: its boxes' lines in order.
    const onMeme = () => captionTexts().join('\n');

    // Nothing is written until you ask; a vibe only picks.
    expect(ai().querySelector('.ie-ai-caption')).toBeNull();
    expect(within(ai()).queryByRole('button', { name: /Regenerate/ })).toBeNull();
    const vibes = within(ai()).getByRole('radiogroup', { name: 'Vibe' });
    expect(within(vibes).getAllByRole('radio')).toHaveLength(7);
    fireEvent.click(within(vibes).getByRole('radio', { name: /Work & Boss/ }));
    expect(within(vibes).getByRole('radio', { name: /Work & Boss/ }).getAttribute('aria-checked')).toBe('true');
    expect(captionTexts()).toEqual(['TOP TEXT', 'BOTTOM TEXT']);

    // The arrow writes four, the first on the meme.
    fireEvent.change(within(ai()).getByRole('textbox', { name: "What's the meme about?" }), { target: { value: 'Mondays' } });
    fireEvent.click(within(ai()).getByRole<HTMLButtonElement>('button', { name: 'Write captions' }));
    await waitFor(() => expect(kicker()).toBe('Caption 1 of 4'));
    expect(onMeme()).toBe(shown());
    const first = shown();
    // The card alone: no idea field or vibes.
    expect(within(ai()).queryByRole('textbox')).toBeNull();
    expect(within(ai()).queryByRole('radiogroup')).toBeNull();

    // › and ‹ step through them on the meme.
    expect(within(ai()).getByRole<HTMLButtonElement>('button', { name: 'Previous caption' }).disabled).toBe(true);
    fireEvent.click(within(ai()).getByRole<HTMLButtonElement>('button', { name: 'Next caption' }));
    expect(kicker()).toBe('Caption 2 of 4');
    expect(onMeme()).toBe(shown());
    fireEvent.click(within(ai()).getByRole<HTMLButtonElement>('button', { name: 'Previous caption' }));
    expect(kicker()).toBe('Caption 1 of 4');
    expect(shown()).toBe(first);

    // › past the last writes four more.
    for (let i = 0; i < 3; i++) fireEvent.click(within(ai()).getByRole<HTMLButtonElement>('button', { name: 'Next caption' }));
    expect(kicker()).toBe('Caption 4 of 4');
    fireEvent.click(within(ai()).getByRole<HTMLButtonElement>('button', { name: 'Next caption' }));
    await waitFor(() => expect(kicker()).toBe('Caption 1 of 4'));
    expect(onMeme()).toBe(shown());

    // Regenerate goes back to the idea (kept) and vibes; the caption stays on the meme.
    const onIt = onMeme();
    fireEvent.click(within(ai()).getByRole<HTMLButtonElement>('button', { name: /Regenerate/ }));
    expect(within(ai()).getByRole<HTMLInputElement>('textbox', { name: "What's the meme about?" }).value).toBe('Mondays');
    expect(ai().querySelector('.ie-ai-caption')).toBeNull();
    expect(onMeme()).toBe(onIt);

    fireEvent.click(within(strip).getByText('AI Caption'));
    expect(screen.queryByRole('dialog', { name: 'AI Caption' })).toBeNull();
  }, 30000);

  it('Filters opens under the AI/Filters strip; tapping AI/Filters again keeps the strip', () => {
    renderEditor();
    openSection('AI tools and photo filters');
    const strip = () => screen.getByRole('toolbar', { name: 'AI and filter tools' });
    fireEvent.click(within(strip()).getByText('Filters'));
    expect(sheet('Filters')).toBeTruthy();
    expect(within(strip()).getByText('Filters').closest('button')!.getAttribute('aria-pressed')).toBe('true');
    closeSheet();
    expect(strip()).toBeTruthy();
    openSection('AI tools and photo filters');
    expect(strip()).toBeTruthy();
  }, 30000);

  it('Text sheet: outline thickness, gradient, letter spacing, line height and shadow', () => {
    renderEditor();
    openTextSheet();
    const panel = sheet('Text');
    fireEvent.change(within(panel).getByLabelText('Outline thickness'), { target: { value: '12' } });
    expect(canvas.props.captions[0].strokeWidth).toBe(12);
    fireEvent.click(within(panel).getByRole('radio', { name: 'Gold gradient' }));
    expect(canvas.props.captions[0].gradient).toEqual(['#f7971e', '#ffd200']);
    fireEvent.change(within(sheet('Text')).getByLabelText('Letter spacing'), { target: { value: '0.2' } });
    fireEvent.change(within(sheet('Text')).getByLabelText('Line height'), { target: { value: '1.5' } });
    expect(canvas.props.captions[0]).toMatchObject({ letterSpacing: 0.2, lineHeight: 1.5 });
    expect(within(sheet('Text')).queryByLabelText('Shadow colour')).toBeNull();
    fireEvent.change(within(sheet('Text')).getByLabelText('Shadow size'), { target: { value: '8' } });
    fireEvent.click(within(within(sheet('Text')).getByRole('radiogroup', { name: 'Shadow colour' })).getByRole('radio', { name: '#ff5a36' }));
    expect(canvas.props.captions[0].shadowColor).toBe('#ff5a36');
    expect(canvas.props.captions[0].shadowSize).toBe(8);
    expect(within(sheet('Text')).getByLabelText('Upload your own font')).toBeTruthy();
    // Turning the outline off hides its thickness.
    fireEvent.click(within(within(sheet('Text')).getByRole('radiogroup', { name: 'Outline colour' })).getByRole('radio', { name: 'None' }));
    expect(within(sheet('Text')).queryByLabelText('Outline thickness')).toBeNull();
  }, 30000);

  it('a tap around the canvas closes the open sheet, and then deselects', () => {
    const { container } = renderEditor();
    openTextSheet();
    const wrapper = container.querySelector('.canvas-wrapper')!;
    fireEvent.pointerDown(wrapper);
    expect(screen.queryByRole('dialog', { name: 'Text' })).toBeNull();
    expect(canvas.props.activeLayerId).toBe(canvas.props.captions[0].id);
    fireEvent.pointerDown(wrapper);
    expect(canvas.props.activeLayerId).toBe(null);
  }, 30000);

  it("an image layer's More is compact: a row of tiles and the look sliders, nothing the bar already has", () => {
    renderEditor();
    openSection('Photos, videos, stickers and emoji');
    fireEvent.click(within(strip('Media tools')).getByText('Templates'));
    fireEvent.click(within(sheet('Templates')).getAllByRole('button', { name: /distracted boyfriend/i })[0]);
    act(() => canvas.props.onSelectLayer(canvas.props.imageLayers[0].id));
    fireEvent.click(within(layerToolbar()).getByText('More'));
    const more = sheet('Photo');
    expect(within(more).getAllByRole('button').map((b) => b.textContent).filter(Boolean)).toEqual(['Mirror', 'Flip', 'Copy', 'Crop']);
    expect(within(more).getByText('Replace')).toBeTruthy();
    for (const gone of ['Face Swap', 'Filters', 'Background', 'Duplicate']) expect(within(more).queryByText(gone)).toBeNull();
    expect(within(more).queryByRole('group', { name: 'Blend mode' })).toBeNull();
    expect(within(more).queryByRole('switch', { name: 'Keep shape when resizing' })).toBeNull();
    expect(within(more).queryByRole('group', { name: 'Images and stickers' })).toBeNull();

    fireEvent.click(within(more).getByText('Flip'));
    fireEvent.change(within(more).getByLabelText('Corner rounding'), { target: { value: '0.3' } });
    fireEvent.change(within(more).getByLabelText('Border width'), { target: { value: '6' } });
    expect(canvas.props.imageLayers[0]).toMatchObject({ flipY: true, cornerRadius: 0.3, borderWidth: 6 });
    expect(within(sheet('Photo')).getByRole('radiogroup', { name: 'Border colour' })).toBeTruthy();
    fireEvent.click(within(sheet('Photo')).getByText('Copy'));
    expect(canvas.props.imageLayers).toHaveLength(2);

    // Crop opens the crop bottom sheet for this layer.
    fireEvent.click(within(sheet('Photo')).getByText('Crop'));
    const cropper = sheet('Crop');
    expect(within(cropper).getByRole('radiogroup', { name: 'Crop shape' })).toBeTruthy();
    fireEvent.click(within(cropper).getByRole<HTMLButtonElement>('button', { name: 'Close Crop' }));
    expect(screen.queryByRole('dialog', { name: 'Crop' })).toBeNull();
  }, 30000);

  it("image layer toolbar has Background (opens Background sheet) and Face Swap buttons", () => {
    renderEditor();
    openSection('Photos, videos, stickers and emoji');
    fireEvent.click(within(strip('Media tools')).getByText('Templates'));
    fireEvent.click(within(sheet('Templates')).getAllByRole('button', { name: /distracted boyfriend/i })[0]);
    act(() => canvas.props.onSelectLayer(canvas.props.imageLayers[0].id));

    // Verify toolbar pill buttons for image layer
    const tb = layerToolbar();
    expect(within(tb).getByText('Background')).toBeTruthy();
    expect(within(tb).getByText('Face Swap')).toBeTruthy();
    expect(within(tb).getByText('Filters')).toBeTruthy();
    expect(within(tb).getByText('More')).toBeTruthy();
    expect(within(tb).queryByText('Crop')).toBeNull();

    // Tapping Background opens Background sheet
    fireEvent.click(within(tb).getByText('Background'));
    const bgSheet = sheet('Background');
    expect(bgSheet).toBeTruthy();
    expect(within(bgSheet).getByRole<HTMLButtonElement>('button', { name: 'Remove Background' })).toBeTruthy();
    expect(within(bgSheet).getByRole<HTMLButtonElement>('button', { name: 'Blur Background' })).toBeTruthy();

    // Tapping Background again closes the sheet
    fireEvent.click(within(tb).getByText('Background'));
    expect(screen.queryByRole('dialog', { name: 'Background' })).toBeNull();
  }, 30000);

  it('the Sticker sheet has flip, size, opacity and shadow', () => {
    renderEditor();
    openSection('Photos, videos, stickers and emoji');
    fireEvent.click(within(strip('Media tools')).getByText('Emoji'));
    fireEvent.click(screen.getByTitle('Laugh Cry'));

    // Flip button removed from toolbar pill; Edit button is present
    expect(within(layerToolbar()).queryByText('Flip')).toBeNull();
    expect(within(layerToolbar()).getByText('Edit')).toBeTruthy();

    fireEvent.click(within(layerToolbar()).getByText('Edit'));
    const media = sheet('Sticker');
    expect(within(media).getByLabelText('Sticker size')).toBeTruthy();

    fireEvent.click(within(media).getByRole('switch', { name: 'Flip sticker' }));
    fireEvent.change(within(media).getByLabelText('Opacity'), { target: { value: '0.5' } });
    fireEvent.change(within(media).getByLabelText('Shadow size'), { target: { value: '12' } });
    expect(canvas.props.stickers[0]).toMatchObject({ flipX: true, opacity: 0.5, shadowSize: 12 });
    expect(within(sheet('Sticker')).getByRole('radiogroup', { name: 'Shadow colour' })).toBeTruthy();

    // Upside down, blend mode, die-cut and corners are omitted
    expect(within(sheet('Sticker')).queryByRole('switch', { name: 'Flip upside down' })).toBeNull();
    expect(within(sheet('Sticker')).queryByRole('group', { name: 'Blend mode' })).toBeNull();
    expect(within(sheet('Sticker')).queryByRole('switch', { name: 'Die-cut border' })).toBeNull();
    expect(within(sheet('Sticker')).queryByLabelText('Corner rounding')).toBeNull();
  }, 30000);

  it('Die-cut button opens bottom sheet to customize border color and width, and toggling closes it', () => {
    renderEditor();
    openSection('Photos, videos, stickers and emoji');
    fireEvent.click(within(strip('Media tools')).getByText('Emoji'));
    fireEvent.click(screen.getByTitle('Laugh Cry'));

    // Tapping Die-cut opens its sheet without adding a border yet
    fireEvent.click(within(layerToolbar()).getByText('Die-cut'));
    const diecut = sheet('Die-cut');
    expect(diecut).toBeTruthy();
    expect(canvas.props.stickers[0].dieCut).toBeFalsy();

    // Picking a colour adds the border in that colour
    const swatches = within(diecut).getByRole('radiogroup', { name: 'Die-cut border colour' });
    fireEvent.click(within(swatches).getByLabelText('#ffd60a'));
    expect(canvas.props.stickers[0].dieCut).toBe(true);
    expect(canvas.props.stickers[0].dieCutColor).toBe('#ffd60a');

    // Border width slider works
    const slider = within(diecut).getByLabelText('Border width');
    fireEvent.change(slider, { target: { value: '10' } });
    expect(canvas.props.stickers[0].dieCutWidth).toBe(10);

    // Tapping Die-cut again closes the sheet
    fireEvent.click(within(layerToolbar()).getByText('Die-cut'));
    expect(screen.queryByRole('dialog', { name: 'Die-cut' })).toBeNull();
  }, 30000);

  it('Media > Stickers has the stickers, and Animated and GIFs only with a Giphy key', () => {
    renderEditor();
    openSection('Photos, videos, stickers and emoji');
    fireEvent.click(within(strip('Media tools')).getByText('Stickers'));
    const panel = sheet('Stickers');
    // (.env isn't in CI; GiphyResults.test has the tabs.)
    expect(within(panel).queryAllByRole('tab').map((b) => b.textContent)).toEqual(import.meta.env.VITE_GIPHY_API_KEY ? ['Stickers', 'Animated', 'GIFs'] : []);
    expect(within(panel).queryByRole('toolbar', { name: 'Stickers categories' })).toBeNull();
    expect(within(panel).getByRole('region', { name: 'Memes' })).toBeTruthy();
  }, 30000);

  it('a picture dropped on the canvas area is added', async () => {
    vi.stubGlobal('Image', LoadingImage);
    const { container } = renderEditor();
    const file = new File([new Uint8Array([1, 2, 3])], 'cat.png', { type: 'image/png' });
    await act(async () => {
      fireEvent.drop(container.querySelector('.canvas-wrapper')!, { dataTransfer: { files: [file], types: ['Files'], getData: () => '' } });
    });
    await vi.waitFor(() => expect(canvas.props.imageLayers).toHaveLength(1));
    vi.unstubAllGlobals();
  }, 30000);

  it("tapping a dock tab deselects the layer and shows that tab's strip", () => {
    renderEditor();
    act(() => canvas.props.onSelectLayer(canvas.props.captions[0].id));
    expect(layerToolbar()).toBeTruthy();
    const dock = screen.getByRole('navigation', { name: 'Editor tools' });
    fireEvent.click(within(dock).getByText('Canvas'));
    expect(canvas.props.activeLayerId).toBe(null);
    expect(screen.queryByRole('toolbar', { name: 'Layer tools' })).toBeNull();
    expect(strip('Canvas tools')).toBeTruthy();
  });

  it('a focused maker shows only its tabs and title; Full editor brings every tab back on the same meme', () => {
    renderEditor({ ...TEMPLATE, editorMode: 'sticker' });
    const tabs = () => within(screen.getByRole('navigation', { name: 'Editor tools' })).getAllByRole('button').map((b) => b.textContent.trim());
    // The Stickers maker opens on its page, over the canvas and dock.
    expect(screen.getByRole('region', { name: 'Make a sticker' })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Editor tools' })).toBeNull();
    expect(screen.getByText('Sticker Studio', { selector: '.ui-topbar-title *' })).toBeTruthy();
    // The Stickers maker has no undo/redo buttons in its top bar.
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Redo' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Full editor' })).toBeNull();
    // Its tour is the full editor's, so it waits for that.
    expect(screen.queryByRole('dialog', { name: 'Editor tour' })).toBeNull();
    cleanup();

    // Another maker's top bar has Full editor.
    renderEditor({ ...TEMPLATE, editorMode: 'social' });
    const captions = canvas.props.captions;
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Full editor' }));
    expect(tabs()).toEqual(['Draw', 'Media', 'Text', 'AI', 'Canvas']);
    // (Its title is said for screen readers only.)
    expect(screen.getByRole('heading', { name: 'Meme Editor' }).className).toContain('maker-unseen');
    expect(screen.queryByRole('button', { name: 'Full editor' })).toBeNull();
    expect(canvas.props.captions).toBe(captions);
  });

  it('the Stickers page with no photo: its card asks for one, with Camera and Templates, and photos to try; nothing to generate yet', async () => {
    vi.stubGlobal('Image', LoadingImage);
    renderEditor({ ...TEMPLATE, defaultCaptions: [], editorMode: 'sticker' });
    expect(screen.getByText('Add a photo', { selector: '.ui-topbar-subtitle' })).toBeTruthy();
    const page = screen.getByRole('region', { name: 'Make a sticker' });
    expect(within(page).getByLabelText('Upload a photo')).toBeTruthy();
    expect(within(page).getByLabelText('Take a photo')).toBeTruthy();
    // The styles and Generate come once there is a photo.
    expect(within(page).queryByRole('radiogroup', { name: 'Sticker style' })).toBeNull();
    expect(within(page).queryByRole('button', { name: 'Generate sticker' })).toBeNull();
    // Templates is the Templates browser; its pick becomes the photo.
    fireEvent.click(within(page).getByRole<HTMLButtonElement>('button', { name: 'Templates' }));
    expect(sheet('Pick a picture')).toBeTruthy();
    fireEvent.click(within(sheet('Pick a picture')).getByRole<HTMLButtonElement>('button', { name: 'Close pick a picture' }));
    // One tap on a photo to try makes it the sticker's.
    fireEvent.click(within(screen.getByRole('region', { name: 'Or try it on one of these' })).getAllByRole('button')[0]);
    expect((await screen.findByRole<HTMLButtonElement>('button', { name: 'Generate sticker' })).disabled).toBe(false);
    expect(canvas.props.imageLayers).toHaveLength(1);
    vi.unstubAllGlobals();
  });

  it('with a photo the Stickers page is ready to generate, and the photo can be removed', () => {
    renderEditor({ ...TEMPLATE, editorMode: 'sticker', imageLayers: [{ id: 'p', url: 'photo.png', x: 0.5, y: 0.5 }] });
    const page = screen.getByRole('region', { name: 'Make a sticker' });
    expect(within(page).getByRole<HTMLButtonElement>('button', { name: 'Generate sticker' }).disabled).toBe(false);
    // Another can take its place.
    expect(within(page).getByLabelText('Change the photo')).toBeTruthy();
    // The styles to cut it in, Classic first and picked.
    const styles = within(page).getByRole('radiogroup', { name: 'Sticker style' });
    expect(within(styles).getAllByRole('radio').map((b) => b.lastChild?.textContent)).toEqual(['Classic', 'Bold', 'Comic', 'Pop', 'Clean', 'Retro']);
    expect(within(styles).getByRole('radio', { name: 'Classic' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(within(styles).getByRole('radio', { name: 'Pop' }));
    expect(within(styles).getByRole('radio', { name: 'Pop' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText('Ready to generate', { selector: '.ui-topbar-subtitle' })).toBeTruthy();
    fireEvent.click(within(page).getByRole<HTMLButtonElement>('button', { name: 'Remove the photo' }));
    expect(canvas.props.imageLayers).toHaveLength(0);
    expect(screen.getByText('Add a photo', { selector: '.ui-topbar-subtitle' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Generate sticker' })).toBeNull();
  });

  it('once the Stickers maker has cut its picture out, its dock has Die-cut, Style, Text, Crop and Effects, the outline styles are under the sticker, and Export is in its header', () => {
    renderEditor({ ...TEMPLATE, editorMode: 'sticker', imageLayers: [{ id: 'p', url: 'cut.png', originalUrl: 'photo.png', x: 0.5, y: 0.5 }] });
    expect(screen.queryByRole('region', { name: 'Make a sticker' })).toBeNull();
    // No other dock: the tools are the dock, Export and undo/redo are in the header.
    expect(screen.queryByRole('navigation', { name: 'Editor tools' })).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Undo' })).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Redo' })).toBeTruthy();
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Export' }));
    expect(screen.getByRole('dialog', { name: 'Export' })).toBeTruthy();
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Export' }));
    expect(screen.getByText('Ready to export', { selector: '.ui-topbar-subtitle' })).toBeTruthy();
    expect([...screen.getByRole('navigation', { name: 'Sticker tools' }).children].map((b) => b.textContent)).toEqual(['Die-cut', 'Style', 'Text', 'Crop', 'Effects']);
    // Style is open when the screen comes up: the outline styles in a row, each on the cut-out; a pick
    // restyles it, leaving nothing of the style before it.
    const styleTool = within(screen.getByRole('navigation', { name: 'Sticker tools' })).getByRole<HTMLButtonElement>('button', { name: /^Style/ });
    expect(styleTool.getAttribute('aria-pressed')).toBe('true');
    const styles = screen.getByRole('radiogroup', { name: 'Sticker style' });
    expect(styles.querySelector('img')!.getAttribute('src')).toBe('cut.png');
    expect(within(styles).getAllByRole('radio').map((b) => b.textContent)).toEqual(['Classic', 'Bold', 'Comic', 'Pop', 'Clean', 'Retro']);
    fireEvent.click(within(styles).getByRole('radio', { name: 'Pop' }));
    expect(within(styles).getByRole('radio', { name: 'Pop' }).getAttribute('aria-checked')).toBe('true');
    expect(canvas.props.imageLayers[0]).toMatchObject({ dieCut: true, dieCutColor: '#ffd60a', dieCutWidth: 14 });
    fireEvent.click(within(styles).getByRole('radio', { name: 'Clean' }));
    expect(canvas.props.imageLayers[0]).toMatchObject({ dieCut: false, shadowSize: 28 });
    fireEvent.click(within(styles).getByRole('radio', { name: 'Classic' }));
    expect(canvas.props.imageLayers[0]).toMatchObject({ dieCut: true, dieCutColor: '#ffffff', dieCutWidth: 12, shadowSize: 0 });
    // Tapped again, it puts its row away.
    fireEvent.click(styleTool);
    expect(screen.queryByRole('radiogroup', { name: 'Sticker style' })).toBeNull();
    expect(styleTool.getAttribute('aria-pressed')).toBe('false');
    // Die-cut opens the DieCutSheet bottom sheet
    const dieCut = within(screen.getByRole('navigation', { name: 'Sticker tools' })).getByRole<HTMLButtonElement>('button', { name: /Die-cut/ });
    expect(dieCut.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(dieCut);
    const diecut = sheet('Die-cut');
    expect(diecut).toBeTruthy();
    expect(dieCut.getAttribute('aria-pressed')).toBe('true');

    // Picking a colour updates dieCutColor
    const swatches = within(diecut).getByRole('radiogroup', { name: 'Die-cut border colour' });
    fireEvent.click(within(swatches).getByLabelText('#ffd60a'));
    expect(canvas.props.imageLayers[0].dieCutColor).toBe('#ffd60a');

    // Tapping Die-cut again closes the sheet
    fireEvent.click(dieCut);
    expect(screen.queryByRole('dialog', { name: 'Die-cut' })).toBeNull();

    // Crop opens its sheet (the crop box goes on the board), one bare row: Cancel, the shapes as words, Done.
    const cropTool = within(screen.getByRole('navigation', { name: 'Sticker tools' })).getByText('Crop');
    fireEvent.click(cropTool);
    const cropSheet = sheet('Crop');
    expect(within(within(cropSheet).getByRole('radiogroup', { name: 'Crop shape' })).getAllByRole('radio').map((r) => r.textContent)).toEqual(['Free', 'Original', '1:1', '4:5', '9:16', '16:9']);
    expect(within(cropSheet).getByRole<HTMLButtonElement>('button', { name: 'Cancel' })).toBeTruthy();
    expect(within(cropSheet).queryByRole('heading', { name: 'Crop' })).toBeNull();
    expect(within(cropSheet).getByRole<HTMLButtonElement>('button', { name: 'Done' })).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: 'Crop photo' })).toBeNull();
    // Tapping Crop again closes it, the sticker as it was.
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Sticker tools' })).getByText('Crop'));
    expect(screen.queryByRole('dialog', { name: 'Crop' })).toBeNull();

    // Effects opens the Filters sheet, and closes when tapped again
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Sticker tools' })).getByText('Effects'));
    expect(sheet('Filters')).toBeTruthy();
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Sticker tools' })).getByText('Effects'));
    expect(screen.queryByRole('dialog', { name: 'Filters' })).toBeNull();

    // Export, in the header, opens the Export sheet
    const exportBtn = screen.getByRole<HTMLButtonElement>('button', { name: 'Export' });
    fireEvent.click(exportBtn);
    expect(sheet('Export')).toBeTruthy();
    // A sticker's is compact: PNG or WebP (JPG has no see-through), 512 px or full size, then
    // Download with Share, Copy and Save beside it.
    expect(within(sheet('Export')).getAllByRole('radio').map((b) => b.textContent).slice(0, 3)).toEqual(['PNG', 'WebP', '512 px']);
    expect(within(sheet('Export')).getAllByRole('button').map((b) => b.getAttribute('aria-label') || b.textContent.trim()).slice(-4)).toEqual(['Download', 'Share', 'Copy', 'Save to Gallery']);
    fireEvent.click(within(sheet('Export')).getByLabelText('Close Export'));
    expect(screen.queryByRole('dialog', { name: 'Export' })).toBeNull();

    // Text shows a row, as the image editor's Text tab: Add Text, Bubble and the looks. Text again hides the row
    // and brings it back.
    const initialCount = canvas.props.captions.length;
    const stickerDock = () => screen.getByRole('navigation', { name: 'Sticker tools' });
    const textRow = () => screen.getByRole('toolbar', { name: 'Text tools' });
    fireEvent.click(within(stickerDock()).getByText('Text'));
    expect(within(textRow()).getAllByRole('button').map((b) => b.textContent)).toEqual(['Add Text', 'Bubble', ...TEXT_LOOKS.map((l) => l.label)]);
    expect(within(stickerDock()).getByText('Text').closest('button')!.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(within(stickerDock()).getByText('Text'));
    expect(screen.queryByRole('toolbar', { name: 'Text tools' })).toBeNull();
    fireEvent.click(within(stickerDock()).getByText('Text'));
    expect(canvas.props.captions).toHaveLength(initialCount);
    // Bubble opens the bubble sheet; Text again brings the row back.
    fireEvent.click(within(textRow()).getByText('Bubble'));
    expect(screen.getByRole('dialog', { name: 'Bubbles' })).toBeTruthy();
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Sticker tools' })).getByText('Text'));
    expect(screen.queryByRole('dialog', { name: 'Bubbles' })).toBeNull();
    // Add Text adds a caption to the sticker.
    fireEvent.click(within(textRow()).getByText('Add Text'));
    expect(canvas.props.captions).toHaveLength(initialCount + 1);
    // A selected caption's pill has no Layers here: Edit, Bubble and Delete.
    act(() => canvas.props.onSelectLayer(canvas.props.captions.at(-1)!.id));
    expect(within(layerToolbar()).queryByRole('button', { name: /Layers|Copy|Duplicate/ })).toBeNull();
    expect([...layerToolbar().querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Edit', 'Bubble', 'Delete']);
    // They show above the tools' dock, which stays; Export stays in the header.
    expect(screen.getByRole('navigation', { name: 'Sticker tools' })).toBeTruthy();
    expect(layerToolbar().compareDocumentPosition(screen.getByRole('navigation', { name: 'Sticker tools' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Export' })).toBeTruthy();
    act(() => canvas.props.onSelectLayer(null));
    expect(screen.getByRole('navigation', { name: 'Sticker tools' })).toBeTruthy();
  });

  it('on the sticker editing screen, selecting text closes a tool sheet that was open', () => {
    renderEditor({ ...TEMPLATE, editorMode: 'sticker', imageLayers: [{ id: 'p', url: 'cut.png', originalUrl: 'photo.png', x: 0.5, y: 0.5 }] });
    const dock = () => screen.getByRole('navigation', { name: 'Sticker tools' });
    fireEvent.click(within(dock()).getByText('Text'));
    fireEvent.click(within(screen.getByRole('toolbar', { name: 'Text tools' })).getByText('Add Text'));
    // The writing mode is drawn outside the editor, so it carries the maker's colour itself.
    expect(screen.getByRole('dialog', { name: 'Write text' }).getAttribute('data-maker')).toBe('stickers');
    const textId = canvas.props.captions.at(-1)!.id;
    act(() => canvas.props.onSelectLayer(null));
    fireEvent.click(within(dock()).getByRole<HTMLButtonElement>('button', { name: /^Die-cut/ }));
    expect(screen.getByRole('dialog', { name: 'Die-cut' })).toBeTruthy();
    act(() => canvas.props.onSelectLayer(textId));
    expect(screen.queryByRole('dialog', { name: 'Die-cut' })).toBeNull();
    expect(layerToolbar()).toBeTruthy();
    // Style's row takes the text's tools' place, also when its row was the open one.
    const tool = (name: RegExp) => within(dock()).getByRole<HTMLButtonElement>('button', { name });
    for (let i = 0; i < 2; i++) {
      expect(tool(/^Text/).getAttribute('aria-pressed')).toBe('true');
      fireEvent.click(tool(/^Style/));
      expect(screen.getByRole('radiogroup', { name: 'Sticker style' })).toBeTruthy();
      expect(tool(/^Style/).getAttribute('aria-pressed')).toBe('true');
      expect(canvas.props.activeLayerId).toBeNull();
      act(() => canvas.props.onSelectLayer(textId));
      expect(layerToolbar()).toBeTruthy();
      expect(screen.queryByRole('radiogroup', { name: 'Sticker style' })).toBeNull();
    }
  });

  it('a press in the room around the canvas deselects, or first closes an open sheet', () => {
    renderEditor({ ...TEMPLATE, editorMode: 'sticker', imageLayers: [{ id: 'p', url: 'cut.png', originalUrl: 'photo.png', x: 0.5, y: 0.5 }] });
    const workspace = document.querySelector('.editor-workspace')!;
    const viewport = document.querySelector('.canvas-viewport')!;
    act(() => canvas.props.onSelectLayer('p'));
    expect(canvas.props.activeLayerId).toBe('p');
    fireEvent.pointerDown(workspace);
    expect(canvas.props.activeLayerId).toBeNull();
    act(() => canvas.props.onSelectLayer('p'));
    fireEvent.pointerDown(viewport);
    expect(canvas.props.activeLayerId).toBeNull();
    // With a sheet open, the press closes it and keeps the selection.
    act(() => canvas.props.onSelectLayer('p'));
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Sticker tools' })).getByRole<HTMLButtonElement>('button', { name: /^Die-cut/ }));
    expect(screen.getByRole('dialog', { name: 'Die-cut' })).toBeTruthy();
    fireEvent.pointerDown(workspace);
    expect(screen.queryByRole('dialog', { name: 'Die-cut' })).toBeNull();
    expect(canvas.props.activeLayerId).toBe('p');
  });

  it('the sticker\'s editing screen has no Move to editor', () => {
    renderEditor({ ...TEMPLATE, editorMode: 'sticker', imageLayers: [{ id: 'p', url: 'cut.png', originalUrl: 'photo.png', x: 0.5, y: 0.5 }] });
    expect(screen.getByRole('navigation', { name: 'Sticker tools' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Move to editor' })).toBeNull();
  });

  it('the Face Swap maker opens on its page (your face and a picture); Memes starts afresh on another meme, still in Face Swap', async () => {
    // No face swap server here: the page says so and offers Retry.
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    try {
      renderEditor({ ...TEMPLATE, editorMode: 'faceswap' });
      const page = screen.getByRole('region', { name: 'Face swap' });
      // A photo of yours, a selfie, or a face from the row under the card.
      expect(within(page).getByLabelText('Upload your face')).toBeTruthy();
      expect(within(page).getByLabelText('Take a selfie')).toBeTruthy();
      const drake = within(page).getByRole<HTMLButtonElement>('button', { name: 'Drake' });
      expect(drake.getAttribute('aria-pressed')).toBe('false');
      fireEvent.click(drake);
      expect(drake.getAttribute('aria-pressed')).toBe('true');
      expect(page.querySelector('.fsw-face img')!.getAttribute('src')).toBe('./faces/drake.jpg');
      // How strongly to swap comes once there is a face.
      expect(within(page).getByRole('slider', { name: 'Swap strength' })).toBeTruthy();
      // The picture is a button, opening a sheet of where to get another.
      fireEvent.click(within(page).getByRole<HTMLButtonElement>('button', { name: 'Change the picture' }));
      const pictureSheet = screen.getByRole('dialog', { name: 'The picture' });
      expect(within(pictureSheet).getByLabelText('Upload a picture to swap into')).toBeTruthy();
      expect(await within(page).findByText('Face swap is offline')).toBeTruthy();
      expect(within(page).getByRole<HTMLButtonElement>('button', { name: 'Swap faces' }).disabled).toBe(true);
      expect(screen.getByText('Face Swap', { selector: '.ui-topbar-title *' })).toBeTruthy();
      expect(screen.getByText('Pick a face and a picture', { selector: '.ui-topbar-subtitle' })).toBeTruthy();

      fireEvent.click(within(pictureSheet).getByRole<HTMLButtonElement>('button', { name: 'Pick a meme' }));
      const picker = sheet('Pick a meme');
      fireEvent.click(within(picker).getAllByRole('button', { name: /distracted/i })[0]);
      expect(canvas.props.imageUrl).not.toBe(TEMPLATE.imageUrl);
      expect(screen.queryByRole('dialog', { name: 'Pick a meme' })).toBeNull();
      expect(screen.getByRole('region', { name: 'Face swap' })).toBeTruthy();
      expect(screen.getByText('Face Swap', { selector: '.ui-topbar-title *' })).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
    }
  }, 30000);

  it('a swapped meme in the Face Swap maker has Swap again and Move to editor, Export in its header, and Bars and Canvas on its strip', () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    try {
      const pic = { src: 'face.png', name: 'Face' };
      renderEditor({ ...TEMPLATE, editorMode: 'faceswap', faceSwap: { face: pic, target: { src: 'original.png', name: 'Meme' } } });
      expect(screen.queryByRole('region', { name: 'Face swap' })).toBeNull();
      const dock = screen.getByRole('navigation', { name: 'Editor tools' });
      expect(within(dock).getAllByRole('button').map((b) => b.textContent.trim())).toEqual(['Swap again', 'Move to editor']);
      expect(screen.getAllByRole('button', { name: 'Export' })).toHaveLength(1);
      expect(screen.getByRole('radiogroup', { name: 'Aspect ratio' })).toBeTruthy();
      expect(within(strip('Face swap tools')).getAllByRole('button').map((b) => b.textContent)).toEqual(['Text', 'Effects', 'Bars', 'Canvas']);
      // Bars turns the header on and opens the bands' sheet, under the strip; tapping it again closes it.
      fireEvent.click(within(strip('Face swap tools')).getByText('Bars'));
      expect(within(sheet('Header & footer')).getByRole('switch', { name: 'Header' }).getAttribute('aria-checked')).toBe('true');
      expect(within(strip('Face swap tools')).getAllByRole('button').map((b) => b.textContent)).toContain('Canvas');
      fireEvent.click(within(strip('Face swap tools')).getByText('Bars'));
      fireEvent.click(within(screen.getByRole('navigation', { name: 'Editor tools' })).getByText('Swap again'));
      const page = screen.getByRole('region', { name: 'Face swap' });
      fireEvent.click(within(page).getByRole<HTMLButtonElement>('button', { name: 'Cancel' }));
      expect(screen.queryByRole('region', { name: 'Face swap' })).toBeNull();
      // Move to editor carries the swapped meme into the full editor.
      fireEvent.click(within(screen.getByRole('navigation', { name: 'Editor tools' })).getByText('Move to editor'));
      expect(within(screen.getByRole('navigation', { name: 'Editor tools' })).getAllByRole('button').map((b) => b.textContent.trim())).toEqual(['Draw', 'Media', 'Text', 'AI', 'Canvas']);
      // On the full editor's Text tab, not the maker's strip.
      expect(screen.queryByRole('toolbar', { name: 'Face swap tools' })).toBeNull();
      expect(strip('Text tools')).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('the Social Card maker opens on its Details form, edits the card live and swaps the kind of card', async () => {
    const { MEME_TEMPLATES } = await import('../data/templates');
    const { unmount } = renderEditor({ ...MEME_TEMPLATES.find((t) => t.id === 'social-tweet-card'), editorMode: 'social' });
    // The form, under the Card tab's strip.
    sheet('Card details');
    expect(within(strip('Card tools')).getAllByRole('button').map((b) => b.textContent)).toEqual(['Details', 'Look']);
    fireEvent.click(within(strip('Card tools')).getByText('Details'));
    expect(within(bar()).getAllByRole('button').map((b) => b.textContent.trim())).toEqual(['Card', 'Text', 'Media', 'Canvas']);
    fireEvent.click(within(strip('Card tools')).getByText('Details'));
    const form = sheet('Card details');
    expect(within(form).getByRole('heading', { name: 'X post' })).toBeTruthy();
    const card = () => canvas.props.captions.find((c) => c.isTweetCard || c.isWhatsAppCard)!;

    fireEvent.change(within(form).getByLabelText('Name'), { target: { value: 'Dhruv' } });
    fireEvent.change(within(form).getByLabelText('Post'), { target: { value: 'shipping on a friday' } });
    expect(card()).toMatchObject({ tweetName: 'Dhruv', text: 'shipping on a friday' });

    unmount();
    // Renders WhatsApp card with its own heading and message list
    renderEditor({ ...MEME_TEMPLATES.find((t) => t.id === 'social-whatsapp-card'), editorMode: 'social' });
    const chat = sheet('Card details');
    expect(within(chat).getByRole('heading', { name: 'WhatsApp' })).toBeTruthy();
    const count = card().waMessages!.length;
    fireEvent.click(within(chat).getByText('Add message'));
    expect(card().waMessages).toHaveLength(count + 1);
    fireEvent.change(within(chat).getByLabelText('Message 1'), { target: { value: 'hi' } });
    expect(card()).toMatchObject({ text: 'hi' });
    expect(card().waMessages![0].text).toBe('hi');
  }, 30000);

  it('the AI Meme maker opens with no meme: the page asks for one, and a pick there waits for Generate', () => {
    renderEditor(aiBlankTemplate('mondays'));
    const page = () => screen.getByRole('region', { name: 'Make an AI meme' });
    expect(within(page()).getByText('Pick a meme to caption')).toBeTruthy();
    expect(screen.getByText('Pick a meme', { selector: '.ui-topbar-subtitle' })).toBeTruthy();
    // One of the popular ones at a tap, or any from See all's Templates; then Generate is ready.
    expect(within(within(page()).getByRole('region', { name: 'Pick a meme to caption' })).getAllByRole('button').length).toBeGreaterThan(5);
    fireEvent.click(within(page()).getByRole<HTMLButtonElement>('button', { name: 'See all' }));
    const card = within(sheet('Pick a meme')).getAllByRole('button').find((b) => b.classList.contains('ie-card'))!;
    fireEvent.click(card);
    expect(within(page()).queryByText('Pick a meme to caption')).toBeNull();
    expect(within(page()).getByRole<HTMLButtonElement>('button', { name: 'Generate captions' }).disabled).toBe(false);
    expect(within(page()).getByLabelText<HTMLInputElement>("What's it about?").value).toBe('mondays');
    expect(within(page()).queryByText(/Writing captions on/)).toBeNull();
  }, 30000);

  it('Generate with no meme yet opens Templates, then writes the captions for the meme picked', async () => {
    renderEditor(aiBlankTemplate());
    const page = () => screen.getByRole('region', { name: 'Make an AI meme' });
    const generate = () => fireEvent.click(within(page()).getByRole<HTMLButtonElement>('button', { name: 'Generate captions' }));
    fireEvent.change(within(page()).getByLabelText("What's it about?"), { target: { value: 'my cat judging me' } });
    // Closed without a pick, nothing is written, not even for a meme picked later.
    generate();
    fireEvent.click(within(sheet('Pick a meme')).getByRole<HTMLButtonElement>('button', { name: 'Close pick a meme' }));
    expect(within(page()).getByText('Pick a meme to caption')).toBeTruthy();
    expect(within(page()).getByLabelText<HTMLInputElement>("What's it about?").value).toBe('my cat judging me');

    generate();
    const card = within(sheet('Pick a meme')).getAllByRole('button').find((b) => b.classList.contains('ie-card'))!;
    const pickedName = card.getAttribute('aria-label');
    fireEvent.click(card);
    await screen.findByRole('navigation', { name: 'AI meme tools' });
    expect(canvas.props.template).toMatchObject({ name: pickedName, aiPrompt: 'my cat judging me', aiGo: false });
    expect(canvas.props.template?.aiIdeas).toHaveLength(4);
    // A caption of two lines is two captions on the meme.
    expect(captionTexts().join(' ')).toBe(canvas.props.template!.aiIdeas![0].replaceAll('\n', ' '));
  }, 30000);

  it('the AI Meme maker opens on its page (the meme, the question with the idea and idea chips, the vibes); sending makes the meme, with the AI captions under it to pick from', async () => {
    renderEditor({ ...TEMPLATE, editorMode: 'ai', aiPrompt: 'mondays' });
    const page = () => screen.getByRole('region', { name: 'Make an AI meme' });
    expect(within(page()).getByLabelText<HTMLInputElement>("What's it about?").value).toBe('mondays');
    expect(within(within(page()).getByRole('group', { name: 'Ideas' })).getAllByRole('button').length).toBeGreaterThan(3);
    expect(screen.getByText('Pick a meme and an idea', { selector: '.ui-topbar-subtitle' })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Editor tools' })).toBeNull();

    // Its own header and the question; the stage holds the meme it's for, Change and Upload.
    expect(within(page()).getByRole('heading', { name: 'What should the meme be about?' })).toBeTruthy();
    expect(within(page()).getByRole('heading', { name: 'AI Meme Studio' })).toBeTruthy();
    expect(within(page()).getByLabelText('Upload a photo')).toBeTruthy();
    // The meme opens the Templates browser; a pick keeps the idea.
    fireEvent.click(within(page()).getByRole<HTMLButtonElement>('button', { name: /^Meme: / }));
    const card = within(sheet('Pick a meme')).getAllByRole('button').find((b) => b.classList.contains('ie-card'))!;
    const pickedName = card.getAttribute('aria-label');
    fireEvent.click(card);
    expect(within(page()).getByRole<HTMLButtonElement>('button', { name: `Meme: ${pickedName}` })).toBeTruthy();
    expect(within(page()).getByLabelText<HTMLInputElement>("What's it about?").value).toBe('mondays');
    // The vibes are tiles on the page, Anything picked to start.
    const vibe = (name: string | RegExp) => within(within(page()).getByRole('radiogroup', { name: 'Choose a vibe' })).getByRole('radio', { name });
    expect(vibe(/Anything/).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(vibe(/Tech & Code/));
    expect(vibe(/Tech & Code/).getAttribute('aria-checked')).toBe('true');

    // Send: the first caption on the meme and the editing page.
    fireEvent.click(within(page()).getByRole<HTMLButtonElement>('button', { name: 'Generate captions' }));
    const tools = await screen.findByRole('navigation', { name: 'AI meme tools' });
    expect(screen.queryByRole('region', { name: 'Make an AI meme' })).toBeNull();
    expect(canvas.props.template?.name).toBe(pickedName);
    const ideas = canvas.props.template!.aiIdeas!;
    expect(ideas).toHaveLength(4);
    // (A caption of two lines is two texts, one in each of the meme's places.)
    const onMeme = () => captionTexts().join('\n');
    expect(onMeme()).toBe(ideas[0]);
    // No AI answers here, which is said.
    expect(screen.getByText(READY_MADE)).toBeTruthy();
    // The tools are the image editor's floating dock, as Sticker Studio's; Captions is open: the four under
    // the meme, the one on it picked, a tap putting another on it.
    expect([...tools.children].map((b) => b.textContent)).toEqual(['Captions', 'Style', 'Text', 'Meme Style', 'Effects']);
    const picks = () => within(screen.getByRole('radiogroup', { name: 'AI captions' })).getAllByRole('radio');
    expect(picks().map((b) => b.textContent)).toEqual(ideas);
    const on = () => picks().map((b) => b.getAttribute('aria-checked') === 'true').indexOf(true);
    expect(on()).toBe(0);
    for (const i of [2, 3, 1]) {
      fireEvent.click(picks()[i]);
      await waitFor(() => expect(onMeme()).toBe(ideas[i]));
      expect(on()).toBe(i);
    }
    // The last tile asks again: four more take their place, the first on the meme.
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Try the AI' }));
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Writing…' }).disabled).toBe(true);
    await screen.findByRole('button', { name: 'Try the AI' });
    expect(picks()).toHaveLength(4);
    expect(on()).toBe(0);
    expect(onMeme()).toBe(picks()[0].textContent);
    // Captions again puts the row away; open again, the new captions are still there.
    const written = picks().map((b) => b.textContent);
    fireEvent.click(within(screen.getByRole('navigation', { name: 'AI meme tools' })).getByText('Captions'));
    expect(screen.queryByRole('radiogroup', { name: 'AI captions' })).toBeNull();
    fireEvent.click(within(screen.getByRole('navigation', { name: 'AI meme tools' })).getByText('Captions'));
    expect(picks().map((b) => b.textContent)).toEqual(written);
    expect(screen.getByRole('radiogroup', { name: 'Aspect ratio' })).toBeTruthy();
    expect(screen.getByText('Ready to export', { selector: '.ui-topbar-subtitle' })).toBeTruthy();
    // No second dock: Export is in its header, as Sticker Studio's, with Back and undo and redo.
    expect(screen.queryByRole('navigation', { name: 'Editor tools' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'AI Meme Studio' })).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Undo' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Move to editor' })).toBeNull();
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Export' }));
    expect(sheet('Export')).toBeTruthy();
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Export' }));
    expect(screen.queryByRole('dialog', { name: 'Export' })).toBeNull();
    // Style shows its looks in a row; a pick restyles the caption.
    const aiTools = () => screen.getByRole('navigation', { name: 'AI meme tools' });
    const aiCap = () => canvas.props.captions.find((c) => c.id.startsWith('cap-ai-'));
    fireEvent.click(within(aiTools()).getByText('Style'));
    const looks = screen.getByRole('radiogroup', { name: 'Caption style' });
    expect(within(looks).getByRole('radio', { name: /Classic/ }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(within(looks).getByRole('radio', { name: /Label/ }));
    expect(aiCap()).toMatchObject({ color: '#000000', bgColor: '#ffffff', bgStyle: 'box' });
    fireEvent.click(within(aiTools()).getByText('Style'));
    expect(screen.queryByRole('radiogroup', { name: 'Caption style' })).toBeNull();
    // Meme Style opens the Meme style sheet; Caption puts a white header with a caption over the framed
    // picture (the AI's two lines stay in the meme's places); again closes it.
    fireEvent.click(within(aiTools()).getByText('Meme Style'));
    const styles = screen.getByRole('radiogroup', { name: 'Meme styles' });
    fireEvent.click(within(styles).getByRole('radio', { name: /^Caption/ }));
    expect(canvas.props.captions.find((c) => c.styleCaption)).toMatchObject({ isHeaderCaption: true });
    expect(canvas.props.canvasHeader).toMatchObject({ enabled: true, bgColor: '#ffffff' });
    expect(canvas.props.memeStyle).toEqual({ id: 'caption', color: '#ffffff' });
    fireEvent.click(within(aiTools()).getByText('Meme Style'));
    expect(screen.queryByRole('dialog', { name: 'Meme style' })).toBeNull();
    // Text shows its row, Add Text and Bubble and the ready-made looks, as Sticker Studio's; Add Text adds a caption.
    fireEvent.click(within(aiTools()).getByText('Text'));
    const textRow = screen.getByRole('toolbar', { name: 'Text tools' });
    expect(within(textRow).getAllByRole('button').map((b) => b.textContent.trim())).toEqual(['Add Text', 'Bubble', ...TEXT_LOOKS.map((l) => l.label)]);
    fireEvent.click(within(textRow).getByText('Bubble'));
    expect(screen.getByRole('dialog', { name: /bubble/i })).toBeTruthy();
    fireEvent.click(within(aiTools()).getByText('Text'));
    fireEvent.click(within(screen.getByRole('toolbar', { name: 'Text tools' })).getByText('Add Text'));
    expect(captionTexts().at(-1)).toBe('NEW TEXT');
    // With a caption selected its tools show, and Captions brings the four back, also when they were open before.
    for (let i = 0; i < 2; i++) {
      act(() => canvas.props.onSelectLayer(aiCap()!.id));
      expect(layerToolbar()).toBeTruthy();
      expect(within(aiTools()).getByText('Text').closest('button')!.getAttribute('aria-pressed')).toBe('true');
      fireEvent.click(within(aiTools()).getByText('Captions'));
      expect(picks()).toHaveLength(4);
      expect(canvas.props.activeLayerId).toBeNull();
    }

    // Back: the same meme, idea and vibe, back on the page.
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Back' }));
    expect(within(page()).getByRole<HTMLButtonElement>('button', { name: `Meme: ${pickedName}` })).toBeTruthy();
    expect(within(page()).getByLabelText<HTMLInputElement>("What's it about?").value).toBe('mondays');
    expect(vibe(/Tech & Code/).getAttribute('aria-checked')).toBe('true');
    expect(captionTexts()).toEqual([]);

    // An idea sends itself, with its vibe.
    fireEvent.click(within(within(page()).getByRole('group', { name: 'Ideas' })).getByRole<HTMLButtonElement>('button', { name: /Mondays/ }));
    await screen.findByRole('navigation', { name: 'AI meme tools' });
    expect(canvas.props.template?.aiIdeas).toHaveLength(4);
    expect(canvas.props.template).toMatchObject({ aiPrompt: 'Mondays', aiCategory: 'work' });
  }, 30000);

  it('the full editor has no Full editor button, and an unknown mode is the full editor', () => {
    renderEditor({ ...TEMPLATE, editorMode: 'nope' });
    // The full editor's top bar says its title for screen readers only; its dock shows which editor it is.
    expect(screen.getByRole('heading', { name: 'Meme Editor' }).className).toContain('maker-unseen');
    expect(within(screen.getByRole('navigation', { name: 'Editor tools' })).getAllByRole('button').map((b) => b.textContent.trim())).toEqual(['Draw', 'Media', 'Text', 'AI', 'Canvas']);
    expect(screen.queryByRole('button', { name: 'Full editor' })).toBeNull();
  });

  it('a sheet from the layer pill keeps the pill above it; picking another layer closes it', () => {
    renderEditor();
    openSection('Photos, videos, stickers and emoji');
    fireEvent.click(within(strip('Media tools')).getByText('Emoji'));
    fireEvent.click(screen.getByTitle('Laugh Cry'));
    // No dock tab is lit while a layer's pill shows.
    expect(screen.getByRole('navigation', { name: 'Editor tools' }).querySelector('[aria-pressed="true"]')).toBeNull();
    // The new sticker's Edit opens the Sticker sheet under the pill, Edit lit.
    fireEvent.click(within(layerToolbar()).getByText('Edit'));
    expect(within(sheet('Sticker')).getByLabelText('Sticker size')).toBeTruthy();
    expect(screen.queryByRole('toolbar', { name: 'Media tools' })).toBeNull();
    expect(within(layerToolbar()).getByText('Edit').closest('button')!.getAttribute('aria-pressed')).toBe('true');
    // Tapping Edit again closes it.
    fireEvent.click(within(layerToolbar()).getByText('Edit'));
    expect(screen.queryByRole('dialog', { name: 'Media' })).toBeNull();
    fireEvent.click(within(layerToolbar()).getByText('Edit'));
    act(() => canvas.props.onSelectLayer(canvas.props.captions[1].id));
    expect(screen.queryByRole('dialog', { name: 'Media' })).toBeNull();
    expect(pill('Layers')).toBeTruthy();
  }, 30000);

});

// The desktop layout (editor/desktop): a rail and its panel, the stage, the inspector.
describe('MemeEditor on a desktop', () => {
  let phone: typeof window.matchMedia;
  const rail = () => within(screen.getByRole('navigation', { name: 'Editor tools' }));
  const tool = (name: string) => rail().getByRole<HTMLButtonElement>('button', { name });
  const inspector = () => screen.getByRole('complementary', { name: / settings$/ });

  beforeEach(() => {
    stubBrowserAPIs();
    phone = window.matchMedia;
    window.matchMedia = (media) => ({ media, matches: media === '(min-width: 1024px)', addEventListener: () => {}, removeEventListener: () => {} }) as unknown as MediaQueryList;
    localStorage.clear();
    localStorage.setItem('meme-maker-editor-tour-v1', JSON.stringify('done'));
  });
  afterEach(() => {
    cleanup();
    window.matchMedia = phone;
  });

  it('has one panel open beside the rail; clicking its tool again shuts it', () => {
    renderEditor();
    expect(rail().getAllByRole('button').map((b) => b.textContent)).toEqual(['Templates', 'Text', 'Photos', 'Stickers', 'Emoji', 'Draw', 'AI', 'History']);
    fireEvent.click(tool('Photos'));
    expect(screen.getByRole('heading', { name: 'Photos' })).toBeTruthy();
    fireEvent.click(tool('Draw'));
    expect(screen.queryByRole('heading', { name: 'Photos' })).toBeNull();
    expect(canvas.ui.drawTool).toBe('brush');
    fireEvent.click(tool('Draw'));
    expect(screen.queryByRole('heading', { name: 'Draw' })).toBeNull();
    expect(canvas.ui.drawTool).toBeNull();
  });

  it('shows the meme’s settings, or the selected layer’s, with every layer under them', () => {
    renderEditor();
    act(() => canvas.props.onSelectLayer(null));
    expect(within(inspector()).getByRole('heading', { name: 'Canvas' })).toBeTruthy();
    act(() => canvas.props.onSelectLayer(canvas.props.captions[0].id));
    expect(within(inspector()).getByRole('heading', { name: 'Text' })).toBeTruthy();
    expect(within(inspector()).getByRole<HTMLTextAreaElement>('textbox', { name: 'Words' }).value).toBe(canvas.props.captions[0].text);
    expect(within(inspector()).getByRole<HTMLButtonElement>('button', { name: /Layers/ }).getAttribute('aria-expanded')).toBe('true');
  });

  it('types a new text’s words in the inspector, and drops it if left empty', () => {
    renderEditor();
    if (tool('Text').getAttribute('aria-expanded') !== 'true') fireEvent.click(tool('Text'));
    const before = canvas.props.captions.length;
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Add text' }));
    const words = screen.getByRole('textbox', { name: 'Words' });
    expect(document.activeElement).toBe(words);
    fireEvent.change(words, { target: { value: 'desktop' } });
    expect(captionTexts()).toContain('desktop');
    fireEvent.change(words, { target: { value: '' } });
    fireEvent.blur(words);
    expect(canvas.props.captions.length).toBe(before);
  });

  it('puts a sheet opened from elsewhere in its place: a rail panel or an inspector section', () => {
    renderEditor();
    act(() => canvas.props.onSelectLayer(null));
    act(() => canvas.ui.openSheet('templates'));
    expect(tool('Templates').getAttribute('aria-expanded')).toBe('true');
    expect(canvas.ui.sheet).toBeNull();
    const watermark = () => within(inspector()).getByRole<HTMLButtonElement>('button', { name: 'Watermark' });
    expect(watermark().getAttribute('aria-expanded')).toBe('false');
    act(() => canvas.ui.openSheet('watermark'));
    expect(watermark().getAttribute('aria-expanded')).toBe('true');
    // Export still opens over the editor.
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Export' }));
    expect(screen.getByRole('dialog', { name: 'Export' })).toBeTruthy();
  });

  it('undoes after a slider was used, though the slider still has the focus', () => {
    renderEditor();
    act(() => canvas.props.onSelectLayer(canvas.props.captions[0].id));
    fireEvent.click(within(inspector()).getByRole<HTMLButtonElement>('button', { name: 'Duplicate' }));
    const count = canvas.props.captions.length;
    const slider = within(inspector()).getAllByRole('slider')[0];
    slider.focus();
    fireEvent.keyDown(slider, { key: 'z', ctrlKey: true });
    expect(canvas.props.captions.length).toBe(count - 1);
  });

  it('keeps the Social Card maker to what goes on a card, led by the card', () => {
    renderEditor({ ...TEMPLATE, editorMode: 'social' });
    expect(rail().getAllByRole('button').map((b) => b.textContent)).toEqual(['Text', 'Photos', 'Stickers', 'Emoji', 'History']);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Full editor' })).toBeTruthy();
  });

  it('edits a made sticker with the sticker’s tools and style', () => {
    const { container } = renderEditor({ ...TEMPLATE, editorMode: 'sticker', imageLayers: [{ id: 'p', url: 'cut.png', originalUrl: 'photo.png', x: 0.5, y: 0.5 }] });
    expect(container.querySelector('.meme-editor--desk')).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Sticker tools' })).toBeNull();
    expect(rail().getAllByRole('button').map((b) => b.textContent)).not.toContain('History');
    expect(within(inspector()).getByRole('group', { name: 'Sticker style' })).toBeTruthy();
  });

  it('has an AI meme’s captions to pick from in the inspector', async () => {
    renderEditor({ ...TEMPLATE, editorMode: 'ai', aiPrompt: 'mondays' });
    const page = () => screen.getByRole('region', { name: 'Make an AI meme' });
    fireEvent.click(within(page()).getByRole<HTMLButtonElement>('button', { name: /^Meme: / }));
    fireEvent.click(within(sheet('Pick a meme')).getAllByRole('button').find((b) => b.classList.contains('ie-card'))!);
    fireEvent.click(within(page()).getByRole<HTMLButtonElement>('button', { name: 'Generate captions' }));
    const list = await screen.findByRole('radiogroup', { name: 'AI captions' }, { timeout: 8000 });
    const ideas = canvas.props.template!.aiIdeas!;
    // A two-line caption is two captions on the meme.
    expect(captionTexts().join('\n')).toBe(ideas[0]);
    expect(inspector().contains(list)).toBe(true);
    fireEvent.click(within(list).getAllByRole('radio')[1]);
    await waitFor(() => expect(captionTexts().join('\n')).toBe(ideas[1]));
  }, 30000);

  it('leaves the makers’ own pages as they are', () => {
    const { container } = renderEditor({ ...TEMPLATE, editorMode: 'faceswap' });
    expect(container.querySelector('.meme-editor--desk')).toBeNull();
  });
});
