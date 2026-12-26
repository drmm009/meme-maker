// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { closeSheetEntry, leaveSheetEntry, useAppHistory } from './useAppHistory';
import type { View } from './views';

describe("a sheet's history entry", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    window.history.replaceState({ view: 'templates' }, '', '/');
  });

  it('goes back off its entry when closed from itself, and not when another is current', () => {
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
    window.history.replaceState({ modal: 'ai', view: 'templates' }, '', '/');
    closeSheetEntry('notifications');
    expect(back).not.toHaveBeenCalled();
    closeSheetEntry('ai');
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('is handed over: a close right after (AI captions after its pick) leaves it for what opens next', () => {
    vi.useFakeTimers();
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
    window.history.replaceState({ modal: 'ai', view: 'templates' }, '', '/');
    leaveSheetEntry('ai');
    closeSheetEntry('ai');
    expect(back).not.toHaveBeenCalled();
    expect(window.history.state).toEqual({ modal: 'ai', view: 'templates', handOff: true });
    // The editor takes the entry over.
    window.history.replaceState({ view: 'editor' }, '', '/');
    vi.runAllTimers();
    expect(back).not.toHaveBeenCalled();
  });

  it('goes as on closing when nothing takes it over', () => {
    vi.useFakeTimers();
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
    window.history.replaceState({ modal: 'account', view: 'templates' }, '', '/');
    leaveSheetEntry('account');
    vi.runAllTimers();
    expect(back).toHaveBeenCalledTimes(1);
  });
});

// The Ideas page ('social') was taken out; a phone's Back can still land on it.
describe("an entry of a page only an older version had", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.history.replaceState({ view: 'templates' }, '', '/');
  });

  const showing = (view: View) => {
    const setView = vi.fn();
    renderHook(() => useAppHistory({ view, setView, template: null, sheets: [], openTemplate: () => {} }));
    return setView;
  };
  const landOn = (state: unknown) => {
    window.history.replaceState(state, '', '/');
    window.dispatchEvent(new PopStateEvent('popstate', { state }));
  };

  it('shows Home, and becomes its entry, so the next Back goes on past it', () => {
    const setView = showing('explore');
    landOn({ view: 'gallery' });
    expect(setView).toHaveBeenLastCalledWith('gallery');
    landOn({ view: 'social' });
    expect(setView).toHaveBeenLastCalledWith('templates');
    expect(window.history.state).toEqual({ view: 'templates' });
  });

  it('is Home when the app is opened again on it, with no second entry', () => {
    window.history.replaceState({ view: 'social' }, '', '/?from=ad');
    const push = vi.spyOn(window.history, 'pushState');
    showing('templates');
    expect(window.history.state).toEqual({ view: 'templates' });
    expect(window.location.search).toBe('?from=ad');
    expect(push).not.toHaveBeenCalled();
  });
});
