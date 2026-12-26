// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { createMemeEditorStore, MemeEditorStoreContext } from '../store/useMemeEditorStore';
import { createEditorUiStore, EditorUiStoreContext } from '../store/useEditorUiStore';
import type { MemeCaption } from '../../../model/memeDocument';
import type { EditorActions } from '../panels/selection';
import DeskTools from '../desktop/DeskTools';
import MemeWords from './MemeWords';
import { inReadingOrder } from './readingOrder';
import StartTemplates from './StartTemplates';
import TextRow from './TextRow';
import { TEXT_LOOKS } from './textLooks';

const FS = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ FS)) as { readFileSync: (file: string, encoding: 'utf8') => string };

type AnyState = Record<string, unknown>;
type Api = { getState: () => AnyState; setState: (s: AnyState) => void };
let doc: Api;
let ui: Api;
const actions = { handleAddCaption: vi.fn(), handleChangeMeme: vi.fn(), handleAddImageFromUrl: vi.fn() };

const BLANK = { id: 'blank', name: 'Blank Canvas', canvasOnly: true, canvasBgColor: '#ffffff', defaultCaptions: [] };
const storesFor = (template: AnyState) => {
  doc = createMemeEditorStore(template) as unknown as Api;
  ui = createEditorUiStore(template) as unknown as Api;
};
const renderIn = (el: ReactElement) => render(
  <MemeEditorStoreContext.Provider value={doc as never}>
    <EditorUiStoreContext.Provider value={ui as never}>{el}</EditorUiStoreContext.Provider>
  </MemeEditorStoreContext.Provider>,
);
const withActions = actions as unknown as EditorActions;

const width = window.innerWidth;
beforeEach(() => { vi.clearAllMocks(); storesFor({ id: 'drake', imageUrl: 'drake.jpg', captions: [] }); });
afterEach(() => { cleanup(); window.innerWidth = width; });

const cap = (id: string, x: number, y: number, more: Partial<MemeCaption> = {}) => ({ id, text: id, x, y, ...more }) as MemeCaption;

describe('the words on the meme', () => {
  it('are read as a page is: down, and from left to right along a row, though its texts are not quite level', () => {
    const texts = [cap('bottom', 0.5, 0.93), cap('right', 0.83, 0.66), cap('middle', 0.57, 0.6), cap('left', 0.18, 0.65), cap('top', 0.5, 0.08)];
    expect(inReadingOrder(texts).map((c) => c.id)).toEqual(['top', 'left', 'middle', 'right', 'bottom']);
    // What came in is left as it was.
    expect(texts[0].id).toBe('bottom');
  });

  it('start with a header bar\'s and end with a footer bar\'s, unless they were dragged out of it', () => {
    const texts = [cap('footer', 0.5, 0.1, { isFooterCaption: true }), cap('picture', 0.5, 0.5), cap('header', 0.5, 0.9, { isHeaderCaption: true })];
    expect(inReadingOrder(texts).map((c) => c.id)).toEqual(['header', 'picture', 'footer']);
    expect(inReadingOrder([{ ...texts[0], hasCustomPos: true }, texts[1]]).map((c) => c.id)).toEqual(['footer', 'picture']);
  });

  it('leave out a hidden or empty text and a social card, and open the one tapped to write in', () => {
    act(() => doc.setState({ captions: [cap('one', 0.5, 0.2), cap('off', 0.5, 0.3, { hidden: true }), cap('blank', 0.5, 0.4, { text: '  ' }), cap('post', 0.5, 0.5, { isTweetCard: true }), cap('two', 0.5, 0.8, { text: 'two\nlines' })] }));
    renderIn(<MemeWords />);
    const chips = screen.getAllByRole('button');
    expect(chips.map((b) => b.textContent)).toEqual(['one', 'two lines']);
    fireEvent.click(chips[1]);
    expect(doc.getState().activeLayerId).toBe('two');
    expect(ui.getState().writingId).toBe('two');
    expect(chips[1].classList.contains('is-on')).toBe(true);
  });

  it('are nothing at all on a meme with none', () => {
    const { container } = renderIn(<MemeWords />);
    expect(container.childElementCount).toBe(0);
  });
});

describe('the Text tools', () => {
  it('add text, open the bubbles, and add text in each look', () => {
    renderIn(<TextRow actions={withActions} />);
    const row = within(screen.getByRole('toolbar', { name: 'Text tools' }));
    fireEvent.click(row.getByText('Add Text'));
    expect(actions.handleAddCaption).toHaveBeenLastCalledWith();
    fireEvent.click(row.getByText('Bubble'));
    expect(ui.getState().sheet).toBe('bubble');
    fireEvent.click(row.getByText('Bubble'));
    expect(ui.getState().sheet).toBeNull();
    for (const l of TEXT_LOOKS) {
      fireEvent.click(row.getByRole('button', { name: l.label }));
      expect(actions.handleAddCaption).toHaveBeenLastCalledWith(l.look);
    }
    expect(row.queryByText('Social Card')).toBeNull();
  });

  it('draw every look, and each sets its own font, colour, outline and box, so none keeps the last one\'s', () => {
    const css = readFileSync('src/components/editor/tools/toolArt.css', 'utf8');
    for (const { id, look } of TEXT_LOOKS) {
      expect(css, id).toContain(`.ta-look--${id}::before`);
      expect(Object.keys(look), id).toEqual(expect.arrayContaining(['fontFamily', 'color', 'stroke', 'bgColor']));
    }
  });
});

describe('a blank canvas\'s templates', () => {
  it('are the popular pictures, no cards or videos; one starts the meme, See all opens the rest', () => {
    storesFor(BLANK);
    renderIn(<StartTemplates actions={withActions} />);
    const all = screen.getAllByRole('button');
    expect(all).toHaveLength(11);
    fireEvent.click(all[1]);
    const picked = actions.handleChangeMeme.mock.calls[0][0] as AnyState;
    expect(picked.name).toBe(all[1].getAttribute('aria-label'));
    expect(picked.type).not.toBe('video');
    expect(picked.category).not.toBe('social');
    fireEvent.click(screen.getByRole('button', { name: 'See all' }));
    expect(ui.getState().sheet).toBe('templates');
  });
});

describe('on a computer', () => {
  const open = (template: AnyState) => { window.innerWidth = 1440; storesFor(template); renderIn(<DeskTools actions={withActions} />); };
  const lit = () => screen.getByRole('navigation', { name: 'Editor tools' }).querySelector('[aria-expanded="true"]')?.textContent;

  it('an empty canvas opens on Templates, and the one picked takes its place', () => {
    open(BLANK);
    expect(lit()).toBe('Templates');
    fireEvent.click(screen.getAllByRole('button', { name: /distracted boyfriend/i })[0]);
    expect(actions.handleChangeMeme).toHaveBeenCalledWith(expect.objectContaining({ name: 'Distracted Boyfriend' }));
  });

  it('anything else opens on Text: Add text, then text in each look', () => {
    open({ id: 'drake', imageUrl: 'drake.jpg' });
    expect(lit()).toBe('Text');
    fireEvent.click(screen.getByRole('button', { name: 'Add text' }));
    expect(actions.handleAddCaption).toHaveBeenLastCalledWith();
    const looks = within(screen.getByRole('group', { name: 'Add text in a look' }));
    expect(looks.getAllByRole('button').map((b) => b.textContent)).toEqual(TEXT_LOOKS.map((l) => l.label));
    fireEvent.click(looks.getByRole('button', { name: 'Neon' }));
    expect(actions.handleAddCaption).toHaveBeenLastCalledWith(TEXT_LOOKS.find((l) => l.id === 'neon')!.look);
    cleanup();
    // A caption layout has words to fill in, and a grid's panels their own cards.
    open({ ...BLANK, defaultCaptions: [{ text: 'TOP TEXT', isHeaderCaption: true }] });
    expect(lit()).toBe('Text');
    cleanup();
    open({ ...BLANK, isNativeLayout: true, layoutDef: { id: '2-vert', slots: 2 }, slotImages: [null, null] });
    expect(lit()).toBe('Text');
  });

  it('Draw shows each tool\'s stroke in the brush\'s colour', () => {
    open({ id: 'drake', imageUrl: 'drake.jpg' });
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Editor tools' })).getByText('Draw'));
    const tools = within(screen.getByRole('toolbar', { name: 'Draw tools' }));
    expect(tools.getAllByRole('button').map((b) => b.textContent)).toEqual(['Brush', 'Glow', 'Marker', 'Eraser', 'Shapes', 'Censor']);
    const stroke = () => tools.getByRole('button', { name: 'Brush' }).querySelector('path')?.getAttribute('stroke');
    expect(stroke()).toBe(ui.getState().brushColor);
    act(() => ui.setState({ brushColor: '#00ff88' }));
    expect(stroke()).toBe('#00ff88');
  });
});
