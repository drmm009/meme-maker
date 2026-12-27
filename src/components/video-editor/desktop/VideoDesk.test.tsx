// @vitest-environment jsdom
// The desktop video editor: the tools at the left, the settings at the right, the timeline under the video and the
// keys. The preview, the export and the meme API are replaced; everything else is real.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, type ReactNode } from 'react';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import VideoEditor from '../VideoEditor';
import { useEditorStore, unrecorded } from '../../../store/useVideoEditorStore';
import { HISTORY_BURST_MS } from '../../../utils/historyBurst';
import { useVideoDesk } from './videoDesk';
import { desktopScreen } from '../../ui/desktopScreen.testing';

vi.mock('../CanvasPreview', () => ({ default: ({ children }: { children?: ReactNode }) => <div data-testid="canvas-preview">{children}</div> }));
vi.mock('../../../utils/ffmpegExport', () => ({ exportVideoFFmpeg: vi.fn(), cancelExport: vi.fn() }));
vi.mock('../../../utils/clipEffects', () => ({
  captureFrame: vi.fn(() => Promise.resolve('blob:still')),
  renderClipEffect: vi.fn(() => Promise.resolve({ url: 'blob:rev', durationMs: 2000 })),
}));
vi.mock('../../../utils/voiceRecorder', () => ({
  canRecordVoice: () => true,
  startVoiceRecording: vi.fn(() => Promise.resolve({
    stop: () => Promise.resolve({ blob: new Blob(['voice'], { type: 'audio/webm' }), type: 'audio/webm', durationMs: 1500 }),
  })),
}));
vi.mock('../../../utils/autoCaptions', () => ({
  generateCaptions: vi.fn(() => Promise.resolve({ captions: [{ text: 'this is', startMs: 0, endMs: 600 }, { text: 'fine.', startMs: 600, endMs: 1200 }], clips: 1 })),
}));
vi.mock('../../../utils/transcriber', () => ({ cancelTranscription: vi.fn() }));
vi.mock('../../../utils/personSegmenter', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  loadPersonSegmenter: vi.fn(() => Promise.resolve()),
  personSegmenterReady: () => false,
}));
vi.mock('../../../services/memeService', () => ({ fetchOpenSourceMemes: () => Promise.resolve([]), fetchVideoClips: () => Promise.resolve([]) }));

const store = () => useEditorStore.getState();
const rail = () => within(screen.getByRole('navigation', { name: 'Add to the video' }));
const tool = (name: string) => rail().getByRole('button', { name });
const timeline = () => screen.getByRole('region', { name: 'Timeline' });
const key = (k: string, more = {}) => fireEvent.keyDown(document.body, { key: k, ...more });
const addText = () => {
  fireEvent.click(tool('Text'));
  // The panel's button; the Text track's + does the same.
  fireEvent.click(screen.getAllByRole('button', { name: 'Add text' }).find((b) => b.textContent === 'Add text')!);
};

let phone: () => void;
beforeEach(() => {
  phone = desktopScreen();
  useVideoDesk.setState({ tool: 'media', sections: {} });
  unrecorded(() => {
    store().clearItems();
    store().setLayoutSlots([]);
    store().setLayoutId(null);
    store().setPlayhead(0);
  });
  useEditorStore.temporal.getState().clear();
});
afterEach(() => {
  cleanup();
  phone();
});

describe('VideoEditor on a desktop', () => {
  it('has the tools, the video’s settings and the timeline all open, with none of the phone’s bars', () => {
    const { container } = render(<VideoEditor onBack={() => {}} />);
    expect(rail().getAllByRole('button').map((b) => b.textContent)).toEqual(['Media', 'Clips', 'Templates', 'Text', 'Stickers', 'Emoji', 'Sounds', 'Voice', 'Subtitles']);
    expect(screen.getByLabelText<HTMLInputElement>('Add videos, photos or sounds').multiple).toBe(true);
    expect(screen.getByRole('complementary', { name: 'Video settings' })).toBeTruthy();
    expect(timeline()).toBeTruthy();
    expect(container.querySelector('.vt-deckbar')).toBeNull();
    expect(screen.queryByRole('toolbar', { name: 'Add tools' })).toBeNull();
  });

  it('opens one panel at a time; its tool again shuts it', () => {
    render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(tool('Text'));
    expect(tool('Text').getAttribute('aria-expanded')).toBe('true');
    expect(tool('Media').getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(tool('Text'));
    expect(useVideoDesk.getState().tool).toBeNull();
  });

  it('adds a text, which is typed in the settings, not over the video', () => {
    render(<VideoEditor onBack={() => {}} />);
    addText();
    expect(store().items).toHaveLength(1);
    expect(screen.queryByRole('dialog', { name: 'Write text' })).toBeNull();
    fireEvent.change(screen.getByRole('textbox', { name: 'Words' }), { target: { value: 'when it works' } });
    expect(JSON.stringify(store().items[0])).toContain('when it works');
    expect(timeline().textContent).toContain('when it works');
  });

  it('splits, duplicates and deletes the picked clip from the timeline’s bar', () => {
    render(<VideoEditor onBack={() => {}} />);
    const bar = () => within(within(timeline()).getByRole('toolbar', { name: 'Clip' }));
    expect(bar().getAllByRole<HTMLButtonElement>('button').every((b) => b.disabled)).toBe(true);
    addText();
    // At the clip's start there is nothing to cut.
    expect(bar().getByText('Split').closest('button')!.disabled).toBe(true);
    act(() => store().setPlayhead(1000));
    fireEvent.click(bar().getByText('Split'));
    expect(store().items).toHaveLength(2);
    fireEvent.click(bar().getByRole('button', { name: 'Duplicate clip' }));
    expect(store().items).toHaveLength(3);
    fireEvent.click(bar().getByRole('button', { name: 'Delete clip' }));
    expect(store().items).toHaveLength(2);
  });

  it('has keys to split, duplicate, undo, step and let go, but not while typing', async () => {
    // Wait out any history burst timer left by the previous test (shared store, isolate: false).
    await new Promise((r) => setTimeout(r, HISTORY_BURST_MS + 50));
    render(<VideoEditor onBack={() => {}} />);
    addText();
    act(() => store().setPlayhead(1000));
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Words' }), { key: 's' });
    expect(store().items).toHaveLength(1);
    key('s');
    expect(store().items).toHaveLength(2);
    key('d', { ctrlKey: true });
    expect(store().items).toHaveLength(3);
    key('ArrowRight', { shiftKey: true });
    expect(store().playhead).toBe(2000);
    key('ArrowLeft');
    expect(Math.round(store().playhead)).toBe(1967);
    key('Escape');
    expect(store().activeItemId).toBeNull();
    expect(screen.getByRole('complementary', { name: 'Video settings' })).toBeTruthy();
    const many = store().items.length;
    key('z', { ctrlKey: true });
    expect(store().items.length).toBeLessThan(many);
  });

  it('opens a track’s tool from the + beside its name', () => {
    render(<VideoEditor onBack={() => {}} />);
    fireEvent.click(within(timeline()).getByRole('button', { name: 'Add sound' }));
    expect(tool('Sounds').getAttribute('aria-expanded')).toBe('true');
  });
});
