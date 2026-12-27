// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import CustomLayoutBuilder from './CustomLayoutBuilder';
import { PICTURES } from './layouts/pictures';
import type { TemplateCaption } from '../data/templates';

beforeEach(() => localStorage.removeItem('canvas_layout_aspect'));
afterEach(() => {
  cleanup();
  localStorage.removeItem('canvas_layout_aspect');
});

const group = (name: string) => within(screen.getByRole('radiogroup', { name }));
const pick = (name: string) => fireEvent.click(group('Layout').getByRole('radio', { name }));
const picked = (name = 'Layout') => group(name).getAllByRole('radio').filter((r) => r.getAttribute('aria-checked') === 'true').map((r) => r.getAttribute('aria-label') ?? r.textContent);
const go = () => fireEvent.click(screen.getByRole('button', { name: /^(Start blank|Use this layout)$/ }));
const canvases = () => [...document.querySelectorAll<HTMLElement>('.cls-item')];

// The template a layout opens with.
function make(kind: 'image' | 'video', layout: string, shape = 'Square 1:1') {
  const onSelect = vi.fn();
  render(<CustomLayoutBuilder kind={kind} onSelectTemplate={onSelect} />);
  fireEvent.click(group('Canvas shape').getByRole('radio', { name: shape }));
  pick(layout);
  go();
  cleanup();
  expect(onSelect).toHaveBeenCalledTimes(1);
  return onSelect.mock.calls[0][0];
}

describe('CustomLayoutBuilder', () => {
  it('opens on a blank canvas: every layout as a tile, by kind, and as a big canvas on the stage', () => {
    render(<CustomLayoutBuilder />);
    expect(screen.getByRole('heading', { name: 'Canvas layout' })).toBeTruthy();
    expect(picked('Kind of meme')).toEqual(['Image']);
    expect(group('Canvas shape').getAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual(['Square 1:1', 'Portrait 4:5', 'Story 9:16', 'Wide 16:9']);
    expect(picked('Canvas shape')).toEqual(['Square 1:1']);
    const tiles = (name: string) => within(screen.getByRole('group', { name })).getAllByRole('radio').map((r) => r.textContent);
    expect(tiles('Basics')).toEqual(['Blank', 'Top bar', 'Bottom bar', 'Two bars']);
    expect(tiles('Meme formats')).toEqual(['Classic', 'Subtitle', 'Poster', 'News flash']);
    expect(tiles('Collages')).toEqual(['Two photos', 'Then & now', 'Side by side', 'Four photos']);
    // Not the grids the collages already have.
    expect(tiles('Grids')).toEqual(['3 rows', '3 columns', '1 over 2', 'Custom']);
    expect(picked()).toEqual(['Blank']);
    expect(screen.getByRole('button', { name: 'Start blank' })).toBeTruthy();
    // The stage has them in the same order, the one picked in front, its name and shape under it.
    expect(canvases().map((c) => c.querySelector('.cls-plaque b')!.textContent)).toEqual(group('Layout').getAllByRole('radio').map((r) => r.textContent));
    expect(canvases().map((c) => c.classList.contains('is-on')).indexOf(true)).toBe(0);
    expect(canvases()[0].querySelector('.cls-plaque')!.textContent).toBe('Blank1:1');
    // Only those in sight and the next are drawn, with the app's own pictures.
    const drawn = () => canvases().filter((c) => c.querySelector('.cla')).map((c) => c.querySelector('.cls-plaque b')!.textContent);
    expect(drawn()).toEqual(['Blank', 'Top bar', 'Bottom bar']);
    pick('Four photos');
    expect(drawn()).toEqual(['Then & now', 'Side by side', 'Four photos', '3 rows', '3 columns']);
    const pictures = [...document.querySelectorAll('.cla-photo')].map((i) => i.getAttribute('src'));
    expect(pictures.every((src) => PICTURES.includes(src!))).toBe(true);
    expect(PICTURES.every((src) => /^\.\/images\/.+\.(jpg|jpeg|webp|png|svg)$/.test(src))).toBe(true);
  });

  it('Video has its own layouts: the bars, and every grid; what both have stays picked', () => {
    render(<CustomLayoutBuilder />);
    pick('Two bars');
    fireEvent.click(group('Kind of meme').getByRole('radio', { name: 'Video' }));
    expect(picked()).toEqual(['Two bars']);
    expect(screen.queryByRole('group', { name: 'Meme formats' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Collages' })).toBeNull();
    expect(within(screen.getByRole('group', { name: 'Grids' })).getAllByRole('radio').map((r) => r.textContent)).toEqual(['2 rows', '2 columns', '3 rows', '3 columns', '1 over 2', '2 by 2', 'Custom']);
    // One only an image has gives way to a blank video.
    fireEvent.click(group('Kind of meme').getByRole('radio', { name: 'Image' }));
    pick('Poster');
    fireEvent.click(group('Kind of meme').getByRole('radio', { name: 'Video' }));
    expect(picked()).toEqual(['Blank']);
    expect(screen.getByText('An empty video, yours to fill')).toBeTruthy();
  });

  it('a pick is shown and said, and opens only at the button, or a tap on the big canvas', () => {
    const onSelect = vi.fn();
    render(<CustomLayoutBuilder onSelectTemplate={onSelect} />);
    pick('Classic');
    expect(onSelect).not.toHaveBeenCalled();
    expect(picked()).toEqual(['Classic']);
    expect(screen.getByText('Big white words on your photo')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start blank' })).toBeNull();
    // One at the side comes to the middle; the one in the middle opens.
    const subtitle = canvases().find((c) => c.querySelector('.cls-plaque b')!.textContent === 'Subtitle')!;
    fireEvent.click(subtitle);
    expect(picked()).toEqual(['Subtitle']);
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(subtitle);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0].name).toBe('Subtitle Meme');
  });

  it('the arrow keys, Home and End move along the choices', () => {
    render(<CustomLayoutBuilder />);
    const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
    group('Layout').getByRole('radio', { name: 'Blank' }).focus();
    press('ArrowRight');
    expect(picked()).toEqual(['Top bar']);
    expect(document.activeElement?.textContent).toBe('Top bar');
    press('End');
    expect(picked()).toEqual(['Custom']);
    press('ArrowRight');
    expect(picked()).toEqual(['Blank']);
    // One stop for the Tab key in each set.
    expect(group('Layout').getAllByRole('radio').filter((r) => r.tabIndex === 0)).toHaveLength(1);
    group('Canvas shape').getByRole('radio', { name: 'Square 1:1' }).focus();
    press('ArrowLeft');
    expect(picked('Canvas shape')).toEqual(['Wide 16:9']);
  });

  it('remembers the shape', () => {
    const { unmount } = render(<CustomLayoutBuilder />);
    fireEvent.click(group('Canvas shape').getByRole('radio', { name: 'Story 9:16' }));
    unmount();
    render(<CustomLayoutBuilder />);
    expect(picked('Canvas shape')).toEqual(['Story 9:16']);
  });

  it('has a Back only where there is somewhere to go', () => {
    const back = vi.fn();
    render(<CustomLayoutBuilder onBack={back} />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(back).toHaveBeenCalledTimes(1);
    cleanup();
    render(<CustomLayoutBuilder />);
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  });
});

describe('what the layouts open with', () => {
  it('a blank canvas or video, in the shape picked', () => {
    expect(make('image', 'Blank', 'Story 9:16')).toMatchObject({ layoutId: '1-panel', canvasOnly: true, aspectRatio: '9:16', defaultCaptions: [] });
    const video = make('video', 'Blank', 'Portrait 4:5');
    expect(video).toMatchObject({ type: 'video', category: 'custom', width: 1080, height: 1350 });
    expect(video.videoLayout).toBeUndefined();
  });

  it('bars, with a caption in each', () => {
    const image = make('image', 'Two bars');
    expect(image.type).toBeUndefined();
    expect(image).toMatchObject({ aspectRatio: '1:1', canvasHeader: { enabled: true }, canvasFooter: { enabled: true } });
    expect(image.defaultCaptions.map((c: TemplateCaption) => [c.text, Boolean(c.isHeaderCaption), Boolean(c.isFooterCaption)])).toEqual([['TOP TEXT', true, false], ['BOTTOM TEXT', false, true]]);
    // Each caption's box hugs its words (no fixed width), so it stays on one line.
    expect(image.defaultCaptions.every((c: TemplateCaption) => !c.hasCustomWidth && c.width === undefined)).toBe(true);
    const video = make('video', 'Top bar');
    expect(video).toMatchObject({ type: 'video', videoLayout: 'header', width: 1080, height: 1080, videoHeader: { enabled: true }, videoFooter: { enabled: false } });
    expect(video.defaultCaptions.map((c: TemplateCaption) => c.text)).toEqual(['TOP TEXT']);
  });

  it('a meme format with its look and words in place', () => {
    const classic = make('image', 'Classic', 'Portrait 4:5');
    expect(classic).toMatchObject({ canvasOnly: true, aspectRatio: '4:5' });
    expect(classic.defaultCaptions.map((c: TemplateCaption) => [c.text, c.fontFamily])).toEqual([['TOP TEXT', 'Impact, sans-serif'], ['BOTTOM TEXT', 'Impact, sans-serif']]);
    expect(make('image', 'Subtitle').defaultCaptions).toMatchObject([{ text: 'Your text', y: 0.9 }]);
    const poster = make('image', 'Poster');
    expect(poster).toMatchObject({ canvasBgColor: '#000000', demotivational: { enabled: true, title: 'YOUR TEXT' } });
    expect(poster.defaultCaptions.map((c: TemplateCaption) => Boolean(c.isDemotivationalTitle || c.isDemotivationalSubtitle))).toEqual([true, true]);
    const news = (shape: string) => make('image', 'News flash', shape).defaultCaptions[0];
    expect(news('Square 1:1')).toMatchObject({ isBreakingNews: true, text: 'YOUR HEADLINE HERE', chyronScale: 1.9 });
    // Smaller on a narrow canvas, so the headline fits it.
    expect(news('Story 9:16').fontSize).toBeLessThan(news('Square 1:1').fontSize);
    expect(news('Story 9:16').chyronScale).toBeLessThan(1.9);
  });

  it('a collage as the editor’s panels, its words already in place', () => {
    const thenNow = make('image', 'Then & now');
    expect(thenNow).toMatchObject({ layoutId: '2-vert', isNativeLayout: true, slotImages: [null, null] });
    // The labels don't hide the panels' start cards.
    expect(thenNow.defaultCaptions.map((c: TemplateCaption) => [c.text, c.isPanelLabel])).toEqual([['HOW IT STARTED', true], ["HOW IT'S GOING", true]]);
    const side = make('image', 'Side by side');
    expect(side).toMatchObject({ layoutId: '2-horiz', canvasFooter: { enabled: true, bgColor: '#ffffff' } });
    expect(side.defaultCaptions[0]).toMatchObject({ isFooterCaption: true, color: '#000000' });
    const four = make('image', 'Four photos');
    expect(four).toMatchObject({ layoutId: '4-grid', canvasHeader: { enabled: true, bgColor: '#ffffff' } });
    expect(four.defaultCaptions[0]).toMatchObject({ isHeaderCaption: true });
  });

  it('a grid: the image editor’s own panels, or the video editor’s, drawn on the shape picked', () => {
    expect(make('image', '1 over 2', 'Portrait 4:5')).toMatchObject({
      category: 'custom', layoutId: '3-hybrid', name: '3 Panels (1 Top / 2 Bottom)', aspectRatio: '4:5', isNativeLayout: true,
      layoutDef: { id: '3-hybrid', slots: 3 }, slotImages: [null, null, null],
    });
    const video = make('video', '2 columns', 'Wide 16:9');
    expect(video).toMatchObject({ type: 'video', category: 'custom', layoutId: '2-horiz', width: 800, height: 450 });
    expect(video.slots).toEqual([{ x: 0, y: 0, width: 400, height: 450 }, { x: 400, y: 0, width: 400, height: 450 }]);
  });

  it('a custom grid, its columns and rows set on the stage and shown there as they change', () => {
    const onSelect = vi.fn();
    render(<CustomLayoutBuilder onSelectTemplate={onSelect} />);
    expect(screen.queryByRole('group', { name: 'Columns' })).toBeNull();
    pick('Custom');
    const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
    const panels = () => canvases().at(-1)!.querySelectorAll('.cla-panel').length;
    expect(panels()).toBe(4);
    fireEvent.click(button('More columns'));
    fireEvent.click(button('Fewer rows'));
    expect(screen.getByText('3 columns', { selector: 'output' })).toBeTruthy();
    expect(screen.getByText('1 row', { selector: 'output' })).toBeTruthy();
    expect(panels()).toBe(3);
    expect(button('Fewer rows').disabled).toBe(true);
    go();
    expect(onSelect.mock.calls[0][0]).toMatchObject({
      layoutId: 'custom-grid', name: 'Custom 3x1', isNativeLayout: true,
      layoutDef: { id: 'custom-grid', slots: 3, cols: 3, rows: 1 }, slotImages: [null, null, null], defaultCaptions: [],
    });
    // Six at most.
    for (let i = 0; i < 3; i++) fireEvent.click(button('More columns'));
    expect(button('More columns').disabled).toBe(true);
    expect(panels()).toBe(6);
  });
});
