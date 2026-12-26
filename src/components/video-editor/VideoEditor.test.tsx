// @vitest-environment jsdom
// Smoke tests for the video editor shell: what the tool rail, timeline and modes do to the store.
// The Konva preview, FFmpeg export and the meme API are replaced; everything else is real.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Profiler, type ReactNode } from 'react';
import { render, screen, fireEvent, cleanup, act, within } from '@testing-library/react';
import VideoEditor, { type VideoEditorTemplate } from './VideoEditor';
import type { Clip, ClipFields } from '../../model/videoProject';

const closeSheet = () => fireEvent.click(screen.getByLabelText(/^Close /));
import { useEditorStore, type VideoEditorState } from '../../store/useVideoEditorStore';
import { useVideoWriter } from './videoWriter';
import { exportVideoFFmpeg } from '../../utils/ffmpegExport';

vi.mock('./CanvasPreview', () => ({ default: ({ children }: { children?: ReactNode }) => <div data-testid="canvas-preview">{children}</div> }));
vi.mock('../../utils/ffmpegExport', () => ({
  exportVideoFFmpeg: vi.fn(() => Promise.resolve({ blob: new Blob(['x'], { type: 'video/mp4' }), fileName: 'meme-studio-1.mp4' })),
  cancelExport: vi.fn(),
}));
vi.mock('../../utils/clipEffects', () => ({
  captureFrame: vi.fn(() => Promise.resolve('blob:still')),
  renderClipEffect: vi.fn(() => Promise.resolve({ url: 'blob:rev', durationMs: 2000 })),
}));
vi.mock('../../utils/voiceRecorder', () => ({
  canRecordVoice: () => true,
  startVoiceRecording: vi.fn(() => Promise.resolve({
    stop: () => Promise.resolve({ blob: new Blob(['voice'], { type: 'audio/webm' }), type: 'audio/webm', durationMs: 1500 }),
  })),
}));
vi.mock('../../utils/autoCaptions', () => ({
  generateCaptions: vi.fn(() => Promise.resolve({ captions: [{ text: 'this is', startMs: 0, endMs: 600 }, { text: 'fine.', startMs: 600, endMs: 1200 }], clips: 1 })),
}));
vi.mock('../../utils/transcriber', () => ({ cancelTranscription: vi.fn() }));
// Background removal's model comes from a CDN: stand in for loading it.
vi.mock('../../utils/personSegmenter', async (importOriginal) => ({
  ...(await importOriginal()),
  loadPersonSegmenter: vi.fn(() => Promise.resolve()),
  personSegmenterReady: () => false,
}));
vi.mock('../../services/memeService', () => ({ fetchOpenSourceMemes: () => Promise.resolve([]), fetchVideoClips: () => Promise.resolve([]) }));

// The store, its clips' fields readable whatever their kind (each test knows what it added).
type AnyClip = Clip & ClipFields;
const store = () => useEditorStore.getState() as Omit<VideoEditorState, 'items'> & { items: AnyClip[] };
// exportVideoFFmpeg as mocked above.
const exportMock = () => vi.mocked(exportVideoFFmpeg);
const clips = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>('.vt-clip')];
// The add tools are one row in the bottom bar; some open a sheet of tiles for where to add from.
const labels = (el: HTMLElement, selector = 'button') => [...el.querySelectorAll(selector)].map((b) => b.textContent);
const addTool = (label: string) => fireEvent.click(within(screen.getByRole('toolbar', { name: 'Add tools' })).getByText(label));
const addFrom = (label: string, tile: string) => {
  addTool(label);
  fireEvent.click(within(screen.getByRole('dialog')).getByText(tile));
};
// Add Text opens the writing mode on the new text; Done leaves it as it is.
const writer = () => screen.queryByRole('dialog', { name: 'Write text' }) as HTMLElement;
const addTextFromRail = () => {
  addTool('Text');
  fireEvent.click(within(writer()).getByRole<HTMLButtonElement>('button', { name: 'Done' }));
};
// A tool in the bottom bar's clip tools, or in one of its tile sheets (a video's Effects and
// Adjust; Arrange's layer moves), opened first. An open sheet is closed.
const pill = () => document.querySelector('.vt-deckbar[role="toolbar"]') as HTMLElement;
const clipTool = (text: string) => {
  if (!pill()) closeSheet();
  const direct = within(pill()).queryByText(text);
  if (direct) return direct;
  for (const name of ['Effects', 'Adjust', 'Arrange']) {
    const button = within(pill()).queryByText(name);
    if (!button) continue;
    fireEvent.click(button);
    const tile = within(screen.getByRole('dialog', { name })).queryByText(text);
    if (tile) return tile;
    closeSheet();
  }
  throw new Error(`No clip tool "${text}"`);
};

beforeEach(() => {
  useVideoWriter.setState({ writingId: null });
  store().clearItems();
  store().setLayoutSlots([]);
  store().setLayoutId(null);
});
afterEach(cleanup);

describe('VideoEditor', () => {
  it('starts with the timeline closed, an empty-state prompt and the add tools', () => {
    const { container } = render(<VideoEditor onBack={() => {}} />);
    expect(container.querySelector('.vt-editor.is-preview')).toBeTruthy();
    const start = screen.getByRole('group', { name: 'Start your video' });
    expect(within(start).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Add a video', 'Link', 'Photo', 'Meme clip']);
    // Opening the timeline puts the prompt away; closing it brings the prompt back.
    fireEvent.click(screen.getByText('Edit'));
    expect(container.querySelector('.vt-editor.is-edit')).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Start your video' })).toBeNull();
    // The top bar steps away; undo and redo move to the play row, before Done.
    expect(container.querySelector('.vt-top-actions .vt-history')).toBeNull();
    expect([...container.querySelectorAll('.vt-transport-end button')].map((b) => b.getAttribute('aria-label') || b.textContent)).toEqual(['Undo', 'Redo', 'Done']);
    fireEvent.click(screen.getByText('Done'));
    expect(container.querySelector('.vt-top-actions .vt-history')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Start your video' })).toBeTruthy();
    expect(container.querySelector('.vt-timeline-wrap')!.textContent).toContain('Add a video');
    // Every add tool on one row, no Back.
    const dock = screen.getByRole('toolbar', { name: 'Add tools' });
    expect(labels(dock)).toEqual(['Video', 'Photo', 'Text', 'Stickers', 'Sounds', 'Voice', 'Subtitles', 'Canvas']);
  });

  it('opens a grid layout with its lines and no start prompt over them', () => {
    const template = { id: 'grid-1', type: 'video', category: 'custom', layoutId: '2-horiz', width: 800, height: 600,
      slots: [{ x: 0, y: 0, width: 400, height: 600 }, { x: 400, y: 0, width: 400, height: 600 }], defaultCaptions: [] };
    render(<VideoEditor template={template} onBack={() => {}} />);
    expect(store().layoutId).toBe('2-horiz');
    expect(store().layoutSlots).toHaveLength(2);
    expect(screen.queryByRole('group', { name: 'Start your video' })).toBeNull();
  });

  it('opens a caption layout with its bars on and its captions as text clips', () => {
    const band = { enabled: true, bgColor: '#000000', height: 120 };
    const template: VideoEditorTemplate = { id: 'cap-1', type: 'video', category: 'custom', width: 1080, height: 1080,
      videoHeader: band, videoFooter: { ...band, enabled: false },
      defaultCaptions: [{ id: 'v-cap-top', text: 'TOP TEXT', fontSize: 60, y: 0.1, align: 'center', color: '#ffffff' }] };
    render(<VideoEditor template={template} onBack={() => {}} />);
    expect(store().videoHeader.enabled).toBe(true);
    expect(store().videoFooter.enabled).toBe(false);
    expect(store().canvasAspectRatio).toBe(1);
    const text = store().items.filter((i) => i.type === 'text');
    expect(text.map((t) => t.text)).toEqual(['TOP TEXT']);
    // In the header bar (the top 120 of the 800-tall square canvas).
    expect(text[0].y).toBeLessThan(120);
  });

  it('keeps the playhead and the clock inside the video', () => {
    const { container } = render(<VideoEditor onBack={() => {}} />);
    act(() => store().setPlayhead(1500));
    expect(container.querySelector('.vt-clock')!.textContent).toBe('0:00 / 0:00');
    act(() => { store().addItem({ type: 'video', url: 'a.mp4', startMs: 0, durationMs: 2000 }); store().setPlayhead(4000); });
    expect(store().playhead).toBe(2000);
    expect(container.querySelector('.vt-clock')!.textContent).toBe('0:02 / 0:02');
  });

  it('opens a sheet of tiles from an add tool, and a setting from a tile', () => {
    render(<VideoEditor onBack={() => {}} />);
    addTool('Sounds');
    expect(labels(screen.getByRole('dialog', { name: 'Add sound' }), '.vt-source-label')).toEqual(['Top sounds', 'All sounds', 'Upload']);
    expect(screen.queryByRole('toolbar', { name: 'Add tools' })).toBeNull();
    fireEvent.click(screen.getByText('Top sounds'));
    expect(screen.getByRole('dialog', { name: 'Top sounds' })).toBeTruthy();
    // Closing it goes back to the sheet it was opened from, closing that to the tools.
    closeSheet();
    expect(screen.getByRole('dialog', { name: 'Add sound' })).toBeTruthy();
    closeSheet();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('toolbar', { name: 'Add tools' })).toBeTruthy();
  });

  it('adds a text clip from the rail and shows it on the timeline', () => {
    const { container } = render(<VideoEditor onBack={() => {}} />);
    addTextFromRail();
    expect(store().items).toHaveLength(1);
    expect(store().items[0]).toMatchObject({ type: 'text', text: 'NEW TEXT' });
    expect(clips(container)).toHaveLength(1);
    expect(clips(container)[0].className).toContain('vt-clip--text');
    expect(screen.queryByText('Start with a video or photo')).toBeNull();
  });

  it('opens a library as a full-height sheet and adds the pick to the timeline', () => {
    render(<VideoEditor onBack={() => {}} />);
    addFrom('Sounds', 'All sounds');
    expect(screen.getByRole('dialog', { name: 'All sounds' })).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Add Vine Boom'));
    expect(store().items[0]).toMatchObject({ type: 'audio', name: 'Vine Boom', url: '/sounds/vine_boom.mp3' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens Add photo and Add video sheets from the add tools', () => {
    render(<VideoEditor onBack={() => {}} />);
    addTool('Photo');
    const image = screen.getByRole('dialog', { name: 'Add photo' });
    expect(labels(image, '.vt-source-label')).toEqual(['Upload', 'Templates']);
    closeSheet();
    addTool('Video');
    const video = screen.getByRole('dialog', { name: 'Add video' });
    expect([...video.querySelectorAll('.vt-source-label')].map((b) => b.textContent)).toEqual(['Upload', 'Link', 'Clips']);
    fireEvent.click(video.querySelectorAll('.vt-source')[2]);
    expect(screen.queryByRole('dialog', { name: 'Add video' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Clips' })).toBeTruthy();
  });

  it('is in Meme video\'s colour, as its card on Home, and so is the card on its empty canvas', () => {
    const { container } = render(<VideoEditor onBack={() => {}} />);
    expect(container.querySelector('.vt-editor')?.getAttribute('data-maker')).toBe('video');
    expect(screen.getByRole('group', { name: 'Start your video' }).getAttribute('data-maker')).toBe('video');
  });

  it('sizes the canvas to a video template, with Original in the size menu for an odd shape', () => {
    useEditorStore.setState({ canvasAspectRatio: 4 / 3 });
    const tall = { id: 'tall', type: 'video', videoUrl: 'tall.mp4', name: 'Tall', width: 720, height: 1280, durationMs: 3000 };
    const { rerender } = render(<VideoEditor template={tall} onBack={() => {}} />);
    expect(store().canvasAspectRatio).toBe(9 / 16);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Canvas size: Reels & TikTok' })).toBeTruthy();

    rerender(<VideoEditor template={{ ...tall, id: 'portrait', width: 1080, height: 1350 }} onBack={() => {}} />);
    expect(store().canvasAspectRatio).toBe(4 / 5);
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Canvas size: Original' }));
    expect(within(screen.getByRole('menu', { name: 'Canvas size' })).getAllByRole('menuitemradio').map((b) => b.textContent)).toEqual(
      expect.arrayContaining([expect.stringContaining('Original')]),
    );
  });

  it('a blank video nobody picked a shape for takes its first clip\'s; one from Choose Canvas Layout, or the size menu, keeps its own', () => {
    const blank = { id: 'blank', type: 'video', category: 'custom', name: 'New video', width: 1080, height: 1080, defaultCaptions: [] };
    const { rerender } = render(<VideoEditor template={{ ...blank, shapePicked: false }} onBack={() => {}} />);
    expect(store()).toMatchObject({ canvasAspectRatio: 1, canvasShapePicked: false });
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Canvas size: Facebook' }));
    fireEvent.click(within(screen.getByRole('menu', { name: 'Canvas size' })).getByRole('menuitemradio', { name: /Reels/ }));
    expect(store()).toMatchObject({ canvasAspectRatio: 9 / 16, canvasShapePicked: true });

    rerender(<VideoEditor template={{ ...blank, id: 'layout' }} onBack={() => {}} />);
    expect(store()).toMatchObject({ canvasAspectRatio: 1, canvasShapePicked: true });
  });

  it('opens the video link sheet from Add video, and from a link pasted onto the editor', () => {
    render(<VideoEditor onBack={() => {}} />);
    addTool('Video');
    fireEvent.click(screen.getByRole('dialog', { name: 'Add video' }).querySelectorAll('.vt-source')[1]);
    const sheet = screen.getByRole('dialog', { name: 'Video from a link' });
    expect(within(sheet).getByRole<HTMLButtonElement>('button', { name: 'Get video' }).disabled).toBe(true);
    fireEvent.change(within(sheet).getByLabelText('Video link'), { target: { value: 'https://www.instagram.com/reel/abc/' } });
    expect(within(sheet).getByText('Instagram link')).toBeTruthy();
    expect(within(sheet).getByRole<HTMLButtonElement>('button', { name: 'Get video' }).disabled).toBe(false);
    closeSheet();

    // A paste with no link in it does nothing.
    fireEvent.paste(document.body, { clipboardData: { getData: () => 'just words' } });
    expect(screen.queryByRole('dialog', { name: 'Video from a link' })).toBeNull();
  });

  it('opens Stickers and GIFs as separate sheets', () => {
    render(<VideoEditor onBack={() => {}} />);
    addTool('Stickers');
    // (GIFs and animated stickers are Giphy's, and .env isn't in CI.)
    const giphy = Boolean(import.meta.env.VITE_GIPHY_API_KEY);
    expect(labels(screen.getByRole('dialog', { name: 'Add sticker' }), '.vt-source-label')).toEqual(giphy ? ['Meme', 'Emoji', 'GIFs'] : ['Meme', 'Emoji']);
    fireEvent.click(screen.getByText('Meme'));
    const stickers = screen.getByRole('dialog', { name: 'Stickers' });
    expect([...stickers.querySelectorAll('[role=tab]')].map((t) => t.textContent)).toEqual(giphy ? ['Stickers', 'Animated'] : []);
    fireEvent.click(screen.getByLabelText('Close stickers'));
    if (!giphy) return;
    addFrom('Stickers', 'GIFs');
    const gifs = screen.getByRole('dialog', { name: 'GIFs' });
    expect(gifs.querySelectorAll('[role=tab]').length).toBe(0);
  });

  it('makes the clips after a faster one follow it, and plays a clip earlier from Arrange', () => {
    act(() => { store().addItem({ type: 'video', url: 'a.mp4', durationMs: 4000 }); store().addItem({ type: 'video', url: 'b.mp4', durationMs: 2000 }); });
    const [a, b] = store().items;
    render(<VideoEditor onBack={() => {}} />);
    act(() => store().setActiveItem(a.id));
    fireEvent.click(clipTool('1×'));
    fireEvent.click(screen.getByRole('radio', { name: '2×' }));
    const spans = () => store().items.map((i) => [i.url, i.startMs, i.endMs]);
    expect(spans()).toEqual([['a.mp4', 0, 2000], ['b.mp4', 2000, 4000]]);
    closeSheet();
    act(() => store().setActiveItem(b.id));
    fireEvent.click(clipTool('Play earlier'));
    expect(spans()).toEqual([['a.mp4', 2000, 4000], ['b.mp4', 0, 2000]]);
    // It is the first now: only later is left.
    expect(screen.getByText('Play earlier').closest('button')!.disabled).toBe(true);
    expect(screen.getByText('Play later').closest('button')!.disabled).toBe(false);
  });

  it('cuts a clip by its ends, the rest closing up after it, and gives back what was cut', () => {
    act(() => { store().addItem({ type: 'video', url: 'a.mp4', durationMs: 4000 }); store().addItem({ type: 'video', url: 'b.mp4', durationMs: 2000 }); store().setActiveItem(store().items[0].id); });
    const { container } = render(<VideoEditor onBack={() => {}} />);
    // (110 pixels are a second.)
    const pull = (edge: 'start' | 'end', seconds: number) => {
      const handle = container.querySelector(`.vt-clip.is-selected .vt-clip-handle--${edge}`)!;
      fireEvent.pointerDown(handle, { button: 0, clientX: 500 });
      fireEvent.pointerMove(window, { clientX: 500 + seconds * 110 });
      const during = store().items.map((i) => [i.startMs, i.endMs]);
      fireEvent.pointerUp(window);
      return during;
    };
    const spans = () => store().items.map((i) => [Math.round(i.startMs), Math.round(i.endMs)]);
    pull('end', -1);
    expect(spans()).toEqual([[0, 3000], [3000, 5000]]);
    // Its start follows the finger, and closes up when let go.
    expect(pull('start', 1)[0][0]).toBeCloseTo(1000);
    expect(spans()).toEqual([[0, 2000], [2000, 4000]]);
    expect(store().items[0].trimStartMs).toBeCloseTo(1000);
    pull('start', -2);
    expect(spans()).toEqual([[0, 3000], [3000, 5000]]);
    expect(store().items[0].trimStartMs).toBeCloseTo(0);
  });

  it('draws nothing of itself again for each frame that plays', () => {
    act(() => { store().addItem({ type: 'video', url: 'a.mp4', durationMs: 4000 }); store().setActiveItem(store().items[0].id); });
    let draws = 0;
    render(<Profiler id="editor" onRender={() => { draws += 1; }}><VideoEditor onBack={() => {}} /></Profiler>);
    draws = 0;
    for (let ms = 16; ms < 900; ms += 16) act(() => store().setPlayhead(ms));
    expect(draws).toBe(0);
    // The clock, once a second.
    act(() => store().setPlayhead(1000));
    expect(draws).toBe(1);
  });

  it('says what to do when a clip can’t be split where the playhead is', () => {
    act(() => { store().addItem({ type: 'video', url: 'a.mp4', durationMs: 4000 }); store().setActiveItem(store().items[0].id); store().setPlayhead(0); });
    render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(clipTool('Split'));
    expect(store().items).toHaveLength(1);
    expect(screen.getByRole('status').textContent).toMatch(/Play or scroll/);
  });

  it('deletes all the picked clips with the Delete key', () => {
    act(() => { for (const url of ['a.mp4', 'b.mp4', 'c.mp4']) store().addItem({ type: 'video', url, durationMs: 1000 }); });
    render(<VideoEditor onBack={() => {}} />);
    act(() => { store().togglePicked(store().items[0].id); store().togglePicked(store().items[1].id); });
    fireEvent.keyDown(window, { key: 'Delete' });
    expect(store().items.map((i) => [i.url, i.startMs])).toEqual([['c.mp4', 0]]);
  });

  it('adds a template from the Templates library', () => {
    render(<VideoEditor onBack={() => {}} />);
    addFrom('Photo', 'Templates');
    expect(screen.getByRole('dialog', { name: 'Templates' })).toBeTruthy();
    fireEvent.click(screen.getByRole('dialog').querySelector('.ie-shelf-card .ie-card')!);
    expect(store().items[0]).toMatchObject({ type: 'image' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('swaps the bar for the clip’s tools on select, and Back steps out again', () => {
    const { container } = render(<VideoEditor onBack={() => {}} />);
    addTextFromRail();
    fireEvent.click(clips(container)[0]);
    expect(store().activeItemId).toBe(store().items[0].id);
    expect(clips(container)[0].className).toContain('is-selected');
    const main = screen.getByRole('toolbar', { name: 'Clip tools' });
    expect(labels(main)).toEqual(['Back', 'Edit', 'Bubble', 'Animate', 'Split', 'Duplicate', 'Select', 'Arrange', 'Delete']);
    // Arrange is the layer order, as tiles.
    fireEvent.click(within(main).getByText('Arrange'));
    expect(labels(screen.getByRole('dialog', { name: 'Arrange' }), '.vt-source-label')).toEqual(['Bring forward', 'Send back']);
    closeSheet();
    // Back, the only one, lets go of the clip and brings the add tools back.
    fireEvent.click(within(screen.getByRole('toolbar', { name: 'Clip tools' })).getByText('Back'));
    expect(store().activeItemId).toBe(null);
    expect(screen.queryByRole('toolbar', { name: 'Clip tools' })).toBeNull();
    expect(screen.getByRole('toolbar', { name: 'Add tools' })).toBeTruthy();
  });

  it('shows a video’s everyday tools in the row, the rest in Effects and Adjust tiles', () => {
    act(() => store().addItem({ type: 'video', url: 'a.mp4', durationMs: 4000 }));
    const { container } = render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(clips(container)[0]);
    expect(labels(screen.getByRole('toolbar', { name: 'Clip tools' })))
      .toEqual(['Back', 'Split', '1×', 'Volume', 'Adjust', 'Filters', 'Effects', 'Green screen', 'Face swap', 'Duplicate', 'Select', 'Arrange', 'Delete']);
    fireEvent.click(screen.getByText('Effects'));
    // No Background tile unless the clip already has background removal on.
    expect(labels(screen.getByRole('dialog', { name: 'Effects' }), '.vt-tool-tile-label')).toEqual(['Freeze', 'Reverse', 'Boomerang', 'Punch']);
    closeSheet();
    fireEvent.click(screen.getByText('Adjust'));
    expect(labels(screen.getByRole('dialog', { name: 'Adjust' }), '.vt-tool-tile-label')).toEqual(['Crop', 'Fit', 'Flip', 'Opacity']);
    // A tile with settings opens its sheet in the tiles' place.
    fireEvent.click(screen.getByText('Opacity'));
    expect(screen.getByRole('dialog', { name: 'Opacity' })).toBeTruthy();
    closeSheet();
    closeSheet();
    // Mute is in the Volume sheet; the row's Effects lights up while an effect is on.
    fireEvent.click(screen.getByText('Volume'));
    fireEvent.click(screen.getByText('Mute'));
    expect(store().items[0].muted).toBe(true);
    closeSheet();
    expect(within(pill()).getByText('Effects').closest('button')!.className).not.toContain('is-on');
    act(() => store().updateItem(store().items[0].id, { punches: [500] }));
    expect(within(pill()).getByText('Effects').closest('button')!.className).toContain('is-on');
  });

  it('duplicates and deletes the selected clip', () => {
    const { container } = render(<VideoEditor onBack={() => {}} />);
    addTextFromRail();
    fireEvent.click(clips(container)[0]);
    fireEvent.click(clipTool('Duplicate'));
    expect(store().items).toHaveLength(2);
    fireEvent.click(clipTool('Delete'));
    expect(store().items).toHaveLength(1);
    expect(store().activeItemId).toBe(null);
  });

  it('picks several clips to duplicate, move and delete together', () => {
    const { container } = render(<VideoEditor onBack={() => {}} />);
    addTextFromRail();
    act(() => { store().addItem({ type: 'text', text: 'B', durationMs: 2000 }); });
    const [a, b] = store().items;
    act(() => { store().updateItem(b.id, { startMs: 4000, endMs: 6000 }); store().setActiveItem(null); });
    // Select on the first clip's pill, then Shift-click the second.
    fireEvent.click(clips(container)[0]);
    fireEvent.click(clipTool('Select'));
    fireEvent.click(clips(container)[1], { shiftKey: true });
    expect(store().selectedIds).toEqual([a.id, b.id]);
    expect(screen.getByText('2 selected')).toBeTruthy();
    expect(clips(container).filter((c) => c.className.includes('is-picked'))).toHaveLength(2);

    // Duplicating puts the copies right after the group and picks them.
    fireEvent.click(screen.getByText('Duplicate'));
    expect(store().items).toHaveLength(4);
    const copies = store().items.filter((i) => store().selectedIds.includes(i.id));
    const groupEnd = Math.max(...store().items.slice(0, 2).map((i) => i.endMs));
    const starts = copies.map((c) => c.startMs).sort((x, y) => x - y);
    expect(starts[0]).toBe(groupEnd);
    expect(starts[1] - starts[0]).toBe(4000 - store().items[0].startMs);

    // Dragging one picked clip moves both.
    const copy = clips(container).find((c) => c.dataset.clipId === copies[0].id)!;
    fireEvent.pointerDown(copy, { clientX: 100, button: 0 });
    fireEvent.pointerMove(window, { clientX: 150 });
    fireEvent.pointerUp(window, { clientX: 150 });
    const moved = store().items.filter((i) => store().selectedIds.includes(i.id));
    const delta = moved[0].startMs - copies[0].startMs;
    expect(delta).toBeGreaterThan(0);
    expect(moved[1].startMs - copies[1].startMs).toBe(delta);

    fireEvent.click(screen.getByText('Delete'));
    expect(store().items.map((i) => i.id)).toEqual([a.id, b.id]);
    expect(screen.queryByText(/selected$/)).toBeNull();
  });

  it('lays the timeline out in five sections by type, each with a row; an empty one’s icon adds one', () => {
    act(() => {
      store().addItem({ type: 'text', text: 'A', durationMs: 2000 });
      store().addItem({ type: 'sticker', url: 'a.png', durationMs: 2000 });
      store().addItem({ type: 'sticker', url: 'b.png', durationMs: 2000 });
      store().setActiveItem(store().items[0].id);
    });
    const { container } = render(<VideoEditor onBack={() => {}} />);
    const sections = [...container.querySelectorAll<HTMLElement>('.vt-section')];
    expect(sections.map((s) => s.className.match(/vt-section--(\w+)/)?.[1])).toEqual(['video', 'image', 'text', 'sticker', 'audio']);
    // The two stickers overlap, so they take two lines of the Stickers section.
    expect(sections[3].querySelectorAll('.vt-row')).toHaveLength(2);
    // Empty Photos and Sounds keep a row each, their icon a button there that lets go of the clip and adds one.
    expect(sections[1].querySelectorAll('.vt-row')).toHaveLength(1);
    expect([...container.querySelectorAll('.vt-waiting-btn')].map((b) => b.getAttribute('aria-label'))).toEqual(['Add photo', 'Add sound']);
    fireEvent.click(within(sections[1]).getByLabelText('Add photo'));
    expect(store().activeItemId).toBe(null);
    expect(screen.getByRole('dialog', { name: 'Add photo' })).toBeTruthy();
  });

  it('hides a clip with the eye on the selected clip, which stays on it while hidden', () => {
    act(() => store().addItem({ type: 'video', url: 'a.mp4', durationMs: 2000 }));
    const { container } = render(<VideoEditor onBack={() => {}} />);
    // No row buttons beside the clips; the eye shows on the selected clip.
    expect(screen.queryByLabelText('Hide clip')).toBeNull();
    expect(screen.queryByLabelText('Mute clip')).toBeNull();
    fireEvent.click(clips(container)[0]);
    fireEvent.click(screen.getByLabelText('Hide clip'));
    expect(store().items[0].hidden).toBe(true);
    expect(store().activeItemId).toBe(store().items[0].id);
    act(() => store().setActiveItem(null));
    expect(clips(container)[0].className).toContain('is-hidden');
    fireEvent.click(screen.getByLabelText('Show clip'));
    expect(store().items[0].hidden).toBe(false);
    expect(screen.queryByLabelText('Hide clip')).toBeNull();
  });

  it('sets video speed and keeps the clip covering the same footage', () => {
    act(() => store().addItem({ type: 'video', url: 'a.mp4', durationMs: 2000 }));
    const { container } = render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(clips(container)[0]);
    fireEvent.click(clipTool('1×'));
    fireEvent.click(screen.getByRole('radio', { name: '1.5×' }));
    expect(store().items[0]).toMatchObject({ playbackRate: 1.5 });
    expect(store().items[0].endMs).toBeCloseTo(2000 / 1.5);
  });

  it('switches between edit and full-screen preview', () => {
    const { container } = render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(screen.getByText('Edit'));
    expect(container.querySelector('.vt-editor.is-edit')).toBeTruthy();
    fireEvent.click(screen.getByText('Done'));
    expect(container.querySelector('.vt-editor.is-preview')).toBeTruthy();
  });

  it('plays and pauses from the transport and the space bar', () => {
    act(() => store().addItem({ type: 'video', url: 'a.mp4', durationMs: 2000 }));
    render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(screen.getByLabelText('Play'));
    expect(store().isPlaying).toBe(true);
    fireEvent.keyDown(window, { code: 'Space' });
    expect(store().isPlaying).toBe(false);
  });

  it('splits the selected clip at the playhead', () => {
    act(() => store().addItem({ type: 'video', url: 'a.mp4', durationMs: 4000 }));
    const { container } = render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(clips(container)[0]);
    act(() => store().setPlayhead(1500));
    fireEvent.click(screen.getByText('Split'));
    expect(store().items.map((i) => [i.startMs, i.endMs])).toEqual([[0, 1500], [1500, 4000]]);
    expect(clips(container)).toHaveLength(2);
  });

  it('sets volume and fades from the volume panel', () => {
    act(() => store().addItem({ type: 'audio', url: 'boom.mp3', durationMs: 2000 }));
    const { container } = render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(clips(container)[0]);
    // A sound's Mute is in its Volume sheet, not on the toolbar; it has no layer to arrange.
    expect(labels(screen.getByRole('toolbar', { name: 'Clip tools' }))).toEqual(['Back', 'Volume', 'Split', 'Duplicate', 'Select', 'Delete']);
    fireEvent.click(screen.getByText('Volume'));
    fireEvent.change(screen.getByRole('slider'), { target: { value: '40' } });
    fireEvent.click(screen.getByText('Fade in'));
    expect(store().items[0]).toMatchObject({ volume: 0.4, fadeInMs: 600 });
    fireEvent.click(screen.getByText('Fade in'));
    expect(store().items[0].fadeInMs).toBe(0);
  });

  it('writes and styles text in the image editor’s writing mode, opened by Add Text and Edit', () => {
    const { container } = render(<VideoEditor onBack={() => {}} />);
    addTool('Text');
    // New text opens straight in the writer, selected.
    const id = store().items[0].id;
    expect(store().activeItemId).toBe(id);
    // In the app's orange, as the image editor's.
    expect(writer().getAttribute('data-maker')).toBeNull();
    const words = within(writer()).getByLabelText<HTMLTextAreaElement>('Words');
    expect(words.value).toBe('NEW TEXT');
    fireEvent.change(words, { target: { value: 'WHEN IT WORKS' } });
    fireEvent.click(within(writer()).getByRole<HTMLButtonElement>('button', { name: 'Fonts' }));
    fireEvent.click(within(writer()).getByRole<HTMLButtonElement>('button', { name: 'Comic Sans' }));
    fireEvent.click(within(writer()).getByRole<HTMLButtonElement>('button', { name: 'Style' }));
    fireEvent.click(within(writer()).getByRole('radio', { name: 'Align right' }));
    fireEvent.click(within(writer()).getByRole<HTMLButtonElement>('button', { name: 'Italic' }));
    fireEvent.keyDown(within(writer()).getByRole('slider', { name: 'Text size' }), { key: 'ArrowUp', shiftKey: true });
    // Video text has no full-width banner.
    fireEvent.click(within(writer()).getByRole<HTMLButtonElement>('button', { name: 'Box' }));
    expect(within(writer()).queryByRole('button', { name: 'Banner' })).toBeNull();
    fireEvent.click(within(writer()).getByRole<HTMLButtonElement>('button', { name: 'Black box' }));
    // Space and Delete don't play or delete while the writer is open.
    fireEvent.keyDown(window, { key: 'Delete' });
    expect(store().items).toHaveLength(1);
    fireEvent.click(within(writer()).getByRole<HTMLButtonElement>('button', { name: 'Done' }));
    expect(writer()).toBeNull();
    expect(store().items[0]).toMatchObject({ text: 'WHEN IT WORKS', fontSize: 110, align: 'right', italic: true, bgColor: 'black' });
    expect(store().items[0].fontFamily).toMatch(/^"Comic Sans MS"/);

    // The text's Edit opens it again.
    fireEvent.click(clips(container)[0]);
    fireEvent.click(clipTool('Edit'));
    expect(within(writer()).getByLabelText<HTMLTextAreaElement>('Words').value).toBe('WHEN IT WORKS');
    // Words left empty remove the text.
    fireEvent.change(within(writer()).getByLabelText<HTMLTextAreaElement>('Words'), { target: { value: '  ' } });
    fireEvent.click(within(writer()).getByRole<HTMLButtonElement>('button', { name: 'Done' }));
    expect(store().items).toHaveLength(0);
  });

  it('edits a sticker and gives it a die-cut border with the image editor’s sticker controls', () => {
    act(() => store().addItem({ type: 'sticker', url: 'a.png', durationMs: 2000, width: 100, height: 100, x: 100, y: 100 }));
    const { container } = render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(clips(container)[0]);
    const main = screen.getByRole('toolbar', { name: 'Clip tools' });
    expect([...main.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Back', 'Split', 'Edit', 'Die-cut', 'Crop', 'Flip', 'Rotate', 'Duplicate', 'Select', 'Arrange', 'Delete']);
    fireEvent.click(clipTool('Edit'));
    fireEvent.change(screen.getByRole('slider', { name: 'Sticker size' }), { target: { value: '0.25' } });
    fireEvent.change(screen.getByRole('slider', { name: 'Shadow size' }), { target: { value: '12' } });
    fireEvent.click(screen.getByRole('switch', { name: 'Flip sticker' }));
    closeSheet();
    fireEvent.click(clipTool('Die-cut'));
    fireEvent.click(screen.getByRole('radio', { name: '#ffd60a' }));
    const sticker = store().items[0];
    expect(sticker).toMatchObject({ shadowSize: 12, flipX: true, dieCut: true, dieCutColor: '#ffd60a' });
    // A quarter of the stage's width, about its centre (150, 150).
    expect(sticker.width! * sticker.scaleX!).toBeCloseTo(200);
    expect(sticker.x).toBeCloseTo(50);
    fireEvent.click(screen.getByRole('switch', { name: 'Die-cut border' }));
    expect(store().items[0].dieCut).toBe(false);
  });

  it('gives a photo the image editor’s photo bar: filters and the look in More', () => {
    act(() => store().addItem({ type: 'image', url: 'a.png', durationMs: 2000, width: 200, height: 100, x: 100, y: 100 }));
    const { container } = render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(clips(container)[0]);
    const main = screen.getByRole('toolbar', { name: 'Clip tools' });
    expect([...main.querySelectorAll('button')].map((b) => b.textContent || b.getAttribute('aria-label')))
      .toEqual(['Back', 'Split', 'Filters', 'Background', 'Motion', 'Face swap', 'More', 'Duplicate', 'Select', 'Arrange', 'Delete']);

    fireEvent.click(clipTool('Filters'));
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: '90s Vintage' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Adjust' }));
    fireEvent.change(screen.getByRole('slider', { name: 'Warmth' }), { target: { value: '40' } });
    expect(store().items[0]).toMatchObject({ filterId: 'vintage', filters: { sepia: 35, warmth: 40 } });
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Reset' }));
    expect(store().items[0]).toMatchObject({ filterId: null, filters: null });
    closeSheet();

    fireEvent.click(within(pill()).getByRole<HTMLButtonElement>('button', { name: /^More/ }));
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Mirror' }));
    fireEvent.change(screen.getByRole('slider', { name: 'Corner rounding' }), { target: { value: '0.5' } });
    fireEvent.change(screen.getByRole('slider', { name: 'Border width' }), { target: { value: '8' } });
    fireEvent.click(screen.getByRole('radio', { name: '#000000' }));
    expect(store().items[0]).toMatchObject({ flipX: true, cornerRadius: 0.5, borderWidth: 8, borderColor: '#000000' });
    // Crop opens the clip's crop sheet.
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Crop' }));
    expect(screen.getByRole('dialog', { name: 'Crop' })).toBeTruthy();
  });

  it('turns green-screen removal on, tunes it and turns it off', () => {
    act(() => store().addItem({ type: 'video', url: 'a.mp4', durationMs: 2000 }));
    const { container } = render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(clips(container)[0]);
    fireEvent.click(clipTool('Green screen'));
    expect(store().items[0].chromaKey).toEqual({ color: 'auto', similarity: 0.22, blend: 0.08 });
    const [strength, edges] = screen.getAllByRole('slider');
    fireEvent.change(strength, { target: { value: '30' } });
    fireEvent.change(edges, { target: { value: '12' } });
    expect(store().items[0].chromaKey).toMatchObject({ similarity: 0.3, blend: 0.12 });
    fireEvent.click(screen.getByText('Turn off'));
    expect(store().items[0].chromaKey).toBe(null);
  });

  it('softens a video clip\'s removed background and turns it off', async () => {
    // Removing a video's background isn't offered any more; a clip saved with it on can still change it.
    act(() => store().addItem({ type: 'video', url: 'a.mp4', durationMs: 2000, bgRemoval: { softness: 0.3 } }));
    const { container } = render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(clips(container)[0]);
    const tool = clipTool('Background');
    await act(async () => { fireEvent.click(tool); });
    fireEvent.change(screen.getByRole('slider', { name: 'Edge softness' }), { target: { value: '0.6' } });
    expect(store().items[0].bgRemoval).toEqual({ softness: 0.6 });
    fireEvent.click(screen.getByRole('switch', { name: 'Remove background' }));
    expect(store().items[0].bgRemoval).toBe(null);
    expect(screen.queryByRole('slider', { name: 'Edge softness' })).toBeNull();
  });

  it('picks a text animation and previews it', () => {
    const previews: string[] = [];
    const onPreview = (e: Event) => previews.push((e as CustomEvent<{ id: string }>).detail.id);
    window.addEventListener('vt-preview-text-animation', onPreview);
    const { container } = render(<VideoEditor onBack={() => {}} />);
    addTextFromRail();
    fireEvent.click(clips(container)[0]);
    fireEvent.click(screen.getByText('Animate'));
    fireEvent.click(screen.getByText('Typewriter'));
    expect(store().items[0].animation).toBe('typewriter');
    expect(previews).toEqual([store().items[0].id]);
    fireEvent.click(screen.getByText('None'));
    expect(store().items[0].animation).toBe(null);
    window.removeEventListener('vt-preview-text-animation', onPreview);
  });

  it('sets the canvas background from the rail', () => {
    render(<VideoEditor onBack={() => {}} />);
    addFrom('Canvas', 'Background');
    fireEvent.click(screen.getByLabelText('#000000'));
    expect(store().backgroundColor).toBe('#000000');
    expect(screen.getByLabelText('#000000').getAttribute('aria-checked')).toBe('true');
    act(() => store().setBackgroundColor('#ffffff'));
  });

  it('adds a watermark to the export and an end card after the last clip', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:test');
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      fillRect: vi.fn(), fillText: vi.fn(), measureText: (s: string) => ({ width: s.length * 20 }),
    } as unknown as CanvasRenderingContext2D);
    const toDataURL = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,card');
    try {
      act(() => store().addItem({ type: 'video', url: 'a.mp4', durationMs: 4000 }));
      render(<VideoEditor onBack={() => {}} />);
      addFrom('Canvas', 'Watermark');
      // Switched on in the heading, then a name (the @ is the field's) and a corner.
      fireEvent.click(screen.getByRole('switch', { name: 'Watermark' }));
      fireEvent.change(screen.getByLabelText('Watermark name'), { target: { value: 'memer' } });
      fireEvent.click(screen.getByLabelText('Top left'));
      expect(store().watermark).toEqual({ text: '@memer', corner: 'tl', enabled: true });
      closeSheet();
      closeSheet();

      addFrom('Canvas', 'End card');
      fireEvent.change(screen.getByLabelText('End card title'), { target: { value: 'Bye' } });
      fireEvent.click(screen.getByLabelText('#ff5e36'));
      fireEvent.click(screen.getByText('Add end card'));
      const card = store().items.find((i) => i.endCard);
      expect(card).toMatchObject({ type: 'image', url: 'data:image/png;base64,card', startMs: 4000, endMs: 6500, endCard: { title: 'Bye', color: '#ff5e36' } });
      // Adding again redraws the same card rather than adding another.
      fireEvent.click(screen.getByText('Update end card'));
      expect(store().items.filter((i) => i.endCard)).toHaveLength(1);
      closeSheet();
      closeSheet();
      // A video added later goes before the end card, which moves along to stay last.
      act(() => store().addItem({ type: 'video', url: 'b.mp4', durationMs: 2000 }));
      expect(store().items.find((i) => i.endCard)).toMatchObject({ startMs: 6000, endMs: 8500 });

      fireEvent.click(screen.getByLabelText('Export'));
      await act(async () => { fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Export video' })); });
      const [items, endMs] = exportMock().mock.calls.at(-1)!;
      expect(endMs).toBe(8500);
      expect(items?.at(-1)).toMatchObject({ type: 'text', text: '@memer', startMs: 0, endMs: 8500, align: 'left' });
      expect(store().items.some((i) => i.text === '@memer')).toBe(false);
    } finally {
      getContext.mockRestore();
      toDataURL.mockRestore();
      act(() => store().setWatermark(null));
    }
  });

  it('exports without auto-downloading and shows the ready card', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:test');
    URL.revokeObjectURL = vi.fn();
    act(() => store().addItem({ type: 'video', url: 'a.mp4', durationMs: 2000 }));
    render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(screen.getByLabelText('Export'));
    await act(async () => { fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Export video' })); });
    expect(exportMock().mock.calls.at(-1)![6]).toMatchObject({ format: 'mp4', resolution: 720, download: false, backgroundColor: '#ffffff' });
    // Generous wait: under a parallel build the ready card can take over a second to show.
    expect(await screen.findByText('Your video is ready', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('Download')).toBeTruthy();
    expect(screen.getByText('Save to My Studio')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Close'));
    expect(screen.queryByText('Your video is ready')).toBeNull();
  });

  it('opens Export as a sheet: Video or GIF, 720p or 1080p HD, with Save and Copy frame beside Export', async () => {
    act(() => store().addItem({ type: 'video', url: 'a.mp4', durationMs: 2000 }));
    const { container } = render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(screen.getByLabelText('Export'));
    const panel = screen.getByRole('dialog', { name: 'Export' });
    expect(within(panel).getAllByRole('radio').map((r) => r.textContent)).toEqual(['Video', 'GIF', '720p', '1080p HD']);
    for (const name of ['Export video', 'Save to My Studio', 'Copy this frame']) expect(within(panel).getByRole<HTMLButtonElement>('button', { name })).toBeTruthy();
    // GIF has no quality to pick.
    fireEvent.click(within(panel).getByRole('radio', { name: 'GIF' }));
    expect(within(panel).queryByRole('radio', { name: '720p' })).toBeNull();
    await act(async () => { fireEvent.click(within(panel).getByRole<HTMLButtonElement>('button', { name: 'Export GIF' })); });
    expect(exportMock().mock.calls.at(-1)![6]).toMatchObject({ format: 'gif' });
    expect(screen.queryByRole('dialog', { name: 'Export' })).toBeNull();
    // The dim closes it.
    fireEvent.click(screen.getByLabelText('Export'));
    expect(screen.getByRole('dialog', { name: 'Export' })).toBeTruthy();
    fireEvent.click(container.querySelector('.vt-export-dim')!);
    expect(screen.queryByRole('dialog', { name: 'Export' })).toBeNull();
  });

  it('Canvas > Meme style lays the video out: Caption puts its text in a white header bar, the bar colour recolours it', () => {
    act(() => store().addItem({ type: 'video', url: 'a.mp4', durationMs: 2000 }));
    act(() => store().addItem({ type: 'text', text: 'WHEN IT WORKS', durationMs: 2000, x: 100, y: 30 }));
    render(<VideoEditor onBack={() => {}} />);
    addFrom('Canvas', 'Meme style');
    const styles = () => screen.getByRole('radiogroup', { name: 'Meme styles' });
    expect(within(styles()).getAllByRole('radio').map((b) => b.querySelector('.ms-name')!.textContent)).toEqual(['Caption', 'Polaroid', 'Classic', 'Black bars', 'Breaking news', 'Subtitle', 'Poster']);
    fireEvent.click(within(styles()).getByRole('radio', { name: /^Caption/ }));
    const text = () => store().items.find((i) => i.type === 'text');
    expect(text()).toMatchObject({ text: 'WHEN IT WORKS', memeStyle: 'caption', align: 'left', color: '#111111' });
    expect(store().videoHeader).toMatchObject({ enabled: true, bgColor: '#ffffff' });
    // Its frame round the picture, in the same colour.
    expect(store().videoFrame).toEqual({ id: 'caption', color: '#ffffff' });
    expect(within(styles()).getByRole('radio', { name: /^Caption/ }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Frame colour' })).getByRole('radio', { name: '#8b5cf6' }));
    expect(store().videoHeader.bgColor).toBe('#8b5cf6');
    expect(store().videoFrame).toEqual({ id: 'caption', color: '#8b5cf6' });
    expect(text()?.color).toBe('#ffffff');
    // Breaking news: the text becomes the news bar's headline, no bars or frame.
    fireEvent.click(within(styles()).getByRole('radio', { name: /^Breaking news/ }));
    expect(text()).toMatchObject({ text: 'WHEN IT WORKS', memeStyle: 'news', isBreakingNews: true });
    expect(store().videoFrame).toBeNull();
    // Poster: the black frame, the text its title under the picture.
    fireEvent.click(within(styles()).getByRole('radio', { name: /^Poster/ }));
    expect(store().videoFrame).toEqual({ id: 'poster', color: '#000000' });
    expect(text()).toMatchObject({ memeStyle: 'poster', isBreakingNews: undefined, fontFamily: 'Times New Roman, serif' });
    // Classic: no bars, the same text over the picture.
    fireEvent.click(within(styles()).getByRole('radio', { name: /^Classic/ }));
    expect(store().videoHeader.enabled).toBe(false);
    expect(store().videoFrame).toBeNull();
    expect(text()).toMatchObject({ text: 'WHEN IT WORKS', memeStyle: 'classic', fontFamily: 'Impact, sans-serif' });
    expect(store().items.filter((i) => i.type === 'text')).toHaveLength(1);
  });

  it("edits a news bar's channel and ticker from its text's toolbar", () => {
    act(() => store().addItem({ type: 'text', text: 'ALIENS LAND', durationMs: 2000, isBreakingNews: true, memeStyle: 'news' }));
    const { container } = render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(clips(container)[0]);
    fireEvent.click(clipTool('News bar'));
    const sheet = screen.getByRole('dialog', { name: 'News bar' });
    fireEvent.change(within(sheet).getByPlaceholderText('MEME NEWS 24'), { target: { value: 'DOGE TV' } });
    fireEvent.change(within(sheet).getByPlaceholderText(/DEVELOPING STORY/), { target: { value: 'More at noon' } });
    expect(store().items[0]).toMatchObject({ newsChannel: 'DOGE TV', newsTicker: 'More at noon' });
  });

  it('has no News bar for a plain text', () => {
    const { container } = render(<VideoEditor onBack={() => {}} />);
    addTextFromRail();
    fireEvent.click(clips(container)[0]);
    expect(screen.queryByRole('button', { name: 'News bar' })).toBeNull();
  });

  it('turns a text into a speech bubble from its toolbar, and back into meme text', () => {
    const { container } = render(<VideoEditor onBack={() => {}} />);
    addTextFromRail();
    fireEvent.click(clips(container)[0]);
    fireEvent.click(clipTool('Bubble'));
    const sheet = screen.getByRole('dialog', { name: 'Bubbles' });
    fireEvent.click(within(sheet).getByRole<HTMLButtonElement>('button', { name: /WhatsApp Sent/ }));
    expect(store().items[0]).toMatchObject({ text: 'NEW TEXT', bubbleStyle: 'whatsapp-send', stroke: 'transparent' });
    expect(store().items[0].width).toBeGreaterThan(0);
    // The one it has, again: plain meme text, its words kept.
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Bubbles' })).getByRole<HTMLButtonElement>('button', { name: /WhatsApp Sent/ }));
    expect(store().items[0]).toMatchObject({ text: 'NEW TEXT', color: '#ffffff', stroke: '#000000', fontFamily: 'Impact, sans-serif' });
    expect(store().items[0].bubbleStyle).toBeUndefined();
  });

  it('drops a sound effect at the playhead with one tap', () => {
    window.HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
    act(() => store().addItem({ type: 'video', url: 'a.mp4', durationMs: 5000 }));
    render(<VideoEditor onBack={() => {}} />);
    act(() => store().setPlayhead(1200));
    addFrom('Sounds', 'Top sounds');
    fireEvent.click(screen.getByText('Vine Boom'));
    const sound = store().items.find((i) => i.type === 'audio');
    expect(sound).toMatchObject({ name: 'Vine Boom', url: '/sounds/vine_boom.mp3', startMs: 1200 });
  });

  it('freezes the frame under the playhead', async () => {
    act(() => store().addItem({ type: 'video', url: 'a.mp4', durationMs: 4000 }));
    const { container } = render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(clips(container)[0]);
    act(() => store().setPlayhead(1500));
    const freeze = clipTool('Freeze');
    await act(async () => { fireEvent.click(freeze); });
    const still = store().items.find((i) => i.isFreeze);
    expect(still).toMatchObject({ url: 'blob:still', startMs: 1500, endMs: 3000 });
    expect(store().busy).toBe(null);
  });

  it('reverses a clip and switches it back', async () => {
    act(() => store().addItem({ type: 'video', url: 'a.mp4', durationMs: 2000 }));
    const { container } = render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(clips(container)[0]);
    const reverse = clipTool('Reverse');
    await act(async () => { fireEvent.click(reverse); });
    expect(store().items[0]).toMatchObject({ url: 'blob:rev', effect: 'reverse' });
    fireEvent.click(clipTool('Reverse'));
    expect(store().items[0]).toMatchObject({ url: 'a.mp4', effect: null });
  });

  it('opens Face swap from Effects, saying when the face swap server is off', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
    act(() => store().addItem({ type: 'video', url: 'a.mp4', durationMs: 4000 }));
    const { container } = render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(clips(container)[0]);
    const swap = clipTool('Face swap');
    fireEvent.click(swap);
    const sheet = screen.getByRole('dialog', { name: 'Face swap' });
    expect(await within(sheet).findByText('Face swap is offline')).toBeTruthy();
    vi.unstubAllGlobals();
  });

  it('adds zoom punches at the playhead and clears them', () => {
    act(() => store().addItem({ type: 'video', url: 'a.mp4', durationMs: 4000 }));
    const { container } = render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(clips(container)[0]);
    fireEvent.click(clipTool('Punch'));
    act(() => store().setPlayhead(1200));
    fireEvent.click(screen.getByText('Punch at playhead'));
    act(() => store().setPlayhead(2500));
    fireEvent.click(screen.getByText('Punch at playhead'));
    expect(store().items[0].punches).toEqual([1200, 2500]);
    expect(container.querySelectorAll('.vt-punch-mark')).toHaveLength(2);
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Remove the punch at 2.5s' }));
    expect(store().items[0].punches).toEqual([1200]);
    fireEvent.click(screen.getByText(/Clear all/));
    expect(store().items[0].punches).toEqual([]);
  });

  it('brings a sticker in front of text', async () => {
    const { drawOrder } = await import('../../utils/layerOrder');
    act(() => {
      store().addItem({ type: 'sticker', url: 'a.png' });
      store().addItem({ type: 'text', text: 'TOP' });
    });
    const { container } = render(<VideoEditor onBack={() => {}} />);
    expect(drawOrder(store().items).map((i) => i.type)).toEqual(['sticker', 'text']);
    fireEvent.click(clips(container).find((c) => c.className.includes('vt-clip--sticker'))!);
    fireEvent.click(clipTool('Bring forward'));
    expect(drawOrder(store().items).map((i) => i.type)).toEqual(['text', 'sticker']);
  });

  it('applies a filter preset and adjustments to a video', () => {
    act(() => store().addItem({ type: 'video', url: 'a.mp4', durationMs: 2000 }));
    const { container } = render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(clips(container)[0]);
    fireEvent.click(clipTool('Filters'));
    // As a photo's Filters: Presets, then the sliders under Adjust.
    fireEvent.click(screen.getByText('Vintage'));
    fireEvent.click(screen.getByRole('tab', { name: 'Adjust' }));
    fireEvent.change(screen.getByRole('slider', { name: 'Brightness' }), { target: { value: '30' } });
    expect(store().items[0].filter).toEqual({ preset: 'vintage', brightness: 30 });
    closeSheet();
    // The pill's Filters button now says which preset is on; Reset in the sheet's heading clears it.
    expect(pill().textContent).toContain('Vintage');
    fireEvent.click(clipTool('Vintage'));
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Reset' }));
    expect(store().items[0].filter).toBe(null);
  });

  it('crops a video to a shape from the crop sheet and resets it from the heading', async () => {
    act(() => store().addItem({ type: 'video', url: 'a.mp4', durationMs: 2000, width: 400, height: 300 }));
    const { container } = render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(clips(container)[0]);
    fireEvent.click(clipTool('Crop'));
    // The video's frame (captureFrame, stood in for) arrives, then its picture loads.
    await act(async () => {});
    const img = container.ownerDocument.querySelector('.vt-crop-frame img')!;
    Object.defineProperty(img, 'naturalWidth', { value: 400 });
    Object.defineProperty(img, 'naturalHeight', { value: 300 });
    fireEvent.load(img);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Reset' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: '1:1' }));
    expect(store().items[0].crop).toMatchObject({ width: 0.75, height: 1 });
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Reset' }));
    expect(store().items[0].crop ?? null).toBe(null);
    expect(screen.getByRole('radio', { name: 'Free' }).getAttribute('aria-checked')).toBe('true');
  });

  it('goes back to the tiles sheet a setting was opened from', () => {
    act(() => store().addItem({ type: 'video', url: 'a.mp4', durationMs: 2000 }));
    const { container } = render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(clips(container)[0]);
    fireEvent.click(screen.getByText('Adjust'));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Adjust' })).getByText('Opacity'));
    expect(screen.getByRole('dialog', { name: 'Opacity' })).toBeTruthy();
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Close Opacity' }));
    expect(screen.getByRole('dialog', { name: 'Adjust' })).toBeTruthy();
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: 'Close Adjust' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('toolbar', { name: 'Clip tools' })).toBeTruthy();
  });

  it('lights the placement a video is in and flips it from tiles', () => {
    act(() => {
      // A tall clip on the 4:3 canvas, so Fit, Fill and Stretch each place it differently.
      store().addItem({ type: 'video', url: 'a.mp4', durationMs: 2000, width: 300, height: 400 });
      store().addItem({ type: 'video', url: 'b.mp4', durationMs: 2000, width: 300, height: 400, bgRemoval: { softness: 0.3 } });
    });
    const { container } = render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(clips(container)[0]);
    fireEvent.click(clipTool('Fit'));
    fireEvent.click(screen.getByRole('radio', { name: /^Fill/ }));
    expect(screen.getByRole('radio', { name: /^Fill/ }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('radio', { name: /^Fit/ }).getAttribute('aria-checked')).toBe('false');
    closeSheet();
    fireEvent.click(clipTool('Flip'));
    fireEvent.click(screen.getByRole<HTMLButtonElement>('button', { name: /^Upside down/ }));
    expect(store().items[0].flipY).toBe(true);
    closeSheet();
    // A clip that already has background removal keeps a Background tile, to turn it off.
    fireEvent.click(clips(container)[1]);
    fireEvent.click(screen.getByText('Effects'));
    expect(labels(screen.getByRole('dialog', { name: 'Effects' }), '.vt-tool-tile-label')).toContain('Background');
  });

  it('records a voiceover over the video and drops it where it started', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:voice');
    act(() => store().addItem({ type: 'video', url: 'a.mp4', durationMs: 5000 }));
    render(<VideoEditor onBack={() => {}} />);
    act(() => store().setPlayhead(1000));
    addTool('Voice');
    await act(async () => { fireEvent.click(screen.getByLabelText('Start recording')); });
    expect(store().isPlaying).toBe(true);
    expect(screen.getByText(/Recording/)).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByLabelText('Stop recording')); });
    expect(store().isPlaying).toBe(false);
    const voice = store().items.find((i) => i.isVoiceover);
    expect(voice).toMatchObject({ type: 'audio', url: 'blob:voice', name: 'Voiceover 1', startMs: 1000, endMs: 2500, mimeType: 'audio/webm' });
  });

  it('sets a transition on a clip that follows another', () => {
    act(() => {
      store().addItem({ type: 'video', url: 'a.mp4', durationMs: 2000 });
      store().addItem({ type: 'video', url: 'b.mp4', durationMs: 2000 });
    });
    const { container } = render(<VideoEditor onBack={() => {}} />);
    const [first, second] = clips(container);
    fireEvent.click(first);
    expect(screen.queryByText('Transition')).toBeNull();
    fireEvent.click(second);
    fireEvent.click(clipTool('Transition'));
    fireEvent.click(screen.getByText('Fade'));
    expect(store().items[1].transitionIn).toEqual({ type: 'fade', durationMs: 500 });
    expect(container.querySelector('.vt-transition-mark')).toBeTruthy();
    fireEvent.click(screen.getByText('None'));
    expect(store().items[1].transitionIn).toBe(null);
  });

  it('generates auto captions from speech, restyles and removes them', async () => {
    render(<VideoEditor onBack={() => {}} />);
    act(() => { store().addItem({ type: 'video', url: 'blob:talk', durationMs: 2000 }); store().setActiveItem(null); });
    addTool('Subtitles');
    await act(async () => { fireEvent.click(screen.getByText('Generate captions')); });
    const captions = () => store().items.filter((i) => i.autoCaption);
    expect(captions().map((i) => [i.text, i.startMs, i.endMs])).toEqual([['THIS IS', 0, 600], ['FINE.', 600, 1200]]);
    expect(screen.getByText('2 captions added. Tap one to edit it.')).toBeTruthy();
    fireEvent.click(screen.getByText('Typewriter'));
    expect(captions().map((i) => [i.text, i.animation])).toEqual([['this is', 'typewriter'], ['fine.', 'typewriter']]);
    fireEvent.click(screen.getByText('Remove'));
    expect(captions()).toHaveLength(0);
    expect(store().items).toHaveLength(1);
  });

  it('calls onBack from the back button', () => {
    const onBack = vi.fn();
    render(<VideoEditor onBack={onBack} />);
    fireEvent.click(screen.getByLabelText('Back'));
    expect(onBack).toHaveBeenCalled();
  });

  it('shows the canvas size beside Export only while the timeline is closed', () => {
    const { container } = render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(screen.getByText('Edit'));
    expect(container.querySelector('.ui-size-menu')).toBeNull();
    fireEvent.click(screen.getByText('Done'));
    const actions = container.querySelector('.vt-top-actions')!;
    expect(actions.querySelector('.ui-size-menu')).toBeTruthy();
    expect(actions.lastElementChild?.textContent).toContain('Export');
    fireEvent.click(screen.getByText('Edit'));
    expect(container.querySelector('.ui-size-menu')).toBeNull();
  });
});
