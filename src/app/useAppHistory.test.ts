// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { closeSheetEntry, leaveSheetEntry } from './useAppHistory';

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
