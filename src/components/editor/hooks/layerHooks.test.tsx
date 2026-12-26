// @vitest-environment jsdom
// The editor's hooks that change layers: unlocking, bubbles, copies, the main photo's background, files coming in.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { editorStores } from '../testing/stores';
import { isLocked, useUnlock } from './useUnlock';
import { useBubbleActions } from './useBubbleActions';
import { useLayerActions } from './useLayerActions';
import { useBackgroundRemoval } from './useBackgroundRemoval';
import { useMediaInput } from './useMediaInput';
import type { MemeCaption } from '../../../model/memeDocument';
import { LoadingImage } from '../../canvas/testing/fixtures';

afterEach(() => vi.restoreAllMocks());

const withText = (o: Partial<MemeCaption> = {}) => {
  const stores = editorStores({ id: 't', name: 'T', imageUrl: 'a.jpg', defaultCaptions: [{ id: 'c', text: 'HI', x: 0.5, y: 0.5, width: 0.4, color: '#ffd60a', fontFamily: 'Anton, sans-serif', ...o }] });
  act(() => stores.doc.getState().setActiveLayerId('c'));
  return stores;
};

describe('useUnlock', () => {
  it('unlocks a text or a shape as one undo step', () => {
    const { doc, wrapper, steps } = withText({ locked: true });
    act(() => doc.setState({ drawings: [{ id: 'd', type: 'shape', shape: 'arrow', color: '#f00', size: 4, points: [{ x: 0, y: 0 }, { x: 9, y: 9 }], locked: true }] } as never));
    act(() => doc.getState().pushHistory());
    const before = steps();
    expect([isLocked(doc.getState(), 'c'), isLocked(doc.getState(), 'd'), isLocked(doc.getState(), null)]).toEqual([true, true, false]);
    const { result } = renderHook(() => useUnlock(), { wrapper });
    act(() => result.current('c'));
    act(() => result.current('d'));
    expect([isLocked(doc.getState(), 'c'), isLocked(doc.getState(), 'd')]).toEqual([false, false]);
    expect(steps()).toBe(before + 2);
  });
});

describe('useBubbleActions', () => {
  it('gives a text its own look back when its bubble is removed', () => {
    const { doc, wrapper } = withText({ stroke: '#123456', strokeWidth: 5, effect: 'arch', curve: 40 });
    const now = () => doc.getState().captions[0];
    const update = (props: Partial<MemeCaption>) => doc.getState().patchLayer('captions', 'c', props);
    const { result } = renderHook(() => useBubbleActions({ activeCaption: now(), updateActiveCaptionProps: update }), { wrapper });
    act(() => result.current.handleApplyBubbleStyle('speech-left'));
    expect(now()).toMatchObject({ bubbleStyle: 'speech-left', curve: 0 });
    expect(now().color).not.toBe('#ffd60a');
    // Another style in between is not the look to go back to.
    act(() => result.current.handleApplyBubbleStyle('imessage-send'));
    act(() => { expect(result.current.handleRemoveBubble()).toBe(false); });
    expect(now()).toMatchObject({ text: 'HI', color: '#ffd60a', fontFamily: 'Anton, sans-serif', stroke: '#123456', strokeWidth: 5, width: 0.4, effect: 'arch', curve: 40 });
    expect(now().bubbleStyle).toBeUndefined();
  });
});

describe('useLayerActions', () => {
  it('makes a copy of a locked layer that can be moved', () => {
    const { doc, wrapper } = withText({ locked: true });
    const { result } = renderHook(() => useLayerActions({ activeCaption: null, activeSticker: null, activeImageLayer: null, updateActiveCaptionProps: () => {}, canvasRef: { current: null } }), { wrapper });
    act(() => result.current.handleDuplicateLayer());
    const { captions, activeLayerId } = doc.getState();
    expect(captions).toHaveLength(2);
    expect(isLocked(doc.getState(), 'c')).toBe(true);
    expect(isLocked(doc.getState(), activeLayerId)).toBe(false);
  });
});

describe('useBackgroundRemoval', () => {
  it('records putting the main photo’s background back as an undo step', async () => {
    const { doc, wrapper, steps } = editorStores({ id: 't', name: 'T', imageUrl: 'cut.png', defaultCaptions: [] });
    act(() => doc.getState().setActiveTemplate((t) => ({ ...t, originalUrl: 'photo.jpg' })));
    act(() => doc.getState().pushHistory());
    const before = steps();
    const { result } = renderHook(() => useBackgroundRemoval(), { wrapper });
    await act(() => result.current.handleRemoveBackground());
    expect(doc.getState().activeTemplate).toMatchObject({ imageUrl: 'photo.jpg', originalUrl: null });
    expect(steps()).toBe(before + 1);
  });

  it('says in the editor when it doesn’t work, and that it isn’t for clips', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    const { doc, ui, wrapper } = editorStores({ id: 't', name: 'T', defaultCaptions: [] });
    act(() => doc.setState({ imageLayers: [{ id: 'p', url: 'photo.png', x: 0.5, y: 0.5 }, { id: 'v', url: 'clip.mp4', x: 0.5, y: 0.5 }], activeLayerId: 'p' }));
    const { result } = renderHook(() => useBackgroundRemoval(), { wrapper });
    await act(() => result.current.handleRemoveBackground());
    expect(ui.getState().pasteToast).toMatchObject({ error: true, text: expect.stringMatching(/Couldn't cut out the subject/) });
    act(() => doc.getState().setActiveLayerId('v'));
    await act(() => result.current.handleApplyBackgroundBlur());
    expect(ui.getState().pasteToast).toMatchObject({ error: true, text: expect.stringMatching(/not on clips/) });
    expect(result.current.isBlurringBg).toBe(false);
  });
});

describe('useMediaInput', () => {
  it('says a picture was added, and leaves a clip to its window', async () => {
    vi.stubGlobal('Image', LoadingImage);
    const { ui, wrapper } = editorStores();
    const add = vi.fn();
    const { result } = renderHook(() => useMediaInput({ handleAddImageLayer: add }), { wrapper });
    act(() => { result.current.addFile(new File(['x'], 'clip.mp4', { type: 'video/mp4' })); });
    await waitFor(() => expect(add).toHaveBeenCalledTimes(1));
    expect(ui.getState().pasteToast).toBe(false);
    act(() => { result.current.addFile(new File(['x'], 'cat.png', { type: 'image/png' }), 'Pasted'); });
    await waitFor(() => expect(ui.getState().pasteToast).toMatchObject({ text: 'Pasted' }));
    expect(add).toHaveBeenCalledTimes(2);
    // One that can't be opened isn't added.
    act(() => { result.current.addFile(new File(['broken'], 'cat.heic', { type: 'image/heic' })); });
    await waitFor(() => expect(ui.getState().pasteToast).toMatchObject({ error: true, text: expect.stringMatching(/can’t be opened here/) }));
    expect(add).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });
});
