// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import VideoBandsPanel from './VideoBandsPanel';
import { useEditorStore } from '../../store/useVideoEditorStore';
import { DEFAULT_VIDEO_BAND } from '../../utils/videoBands';

beforeEach(() => {
  useEditorStore.setState({ videoHeader: DEFAULT_VIDEO_BAND, videoFooter: DEFAULT_VIDEO_BAND, layoutSlots: [], canvasAspectRatio: 16 / 9, items: [] });
});
afterEach(cleanup);

describe('VideoBandsPanel', () => {
  it('switches the header bar on, then sets one colour for both bars', () => {
    render(<VideoBandsPanel />);
    expect(screen.getByText(/Switch one on/)).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: 'Header' }));
    expect(useEditorStore.getState().videoHeader.enabled).toBe(true);
    expect(useEditorStore.getState().videoFooter.enabled).toBe(false);

    fireEvent.click(screen.getByRole('radio', { name: /#ff5a36/i }));
    expect(useEditorStore.getState().videoHeader.bgColor).toBe('#ff5a36');
    expect(useEditorStore.getState().videoFooter.bgColor).toBe('#ff5a36');
  });

  it('fits grid panels cleanly between header and footer on 16:9 and restores them when turned off', () => {
    useEditorStore.setState({
      canvasAspectRatio: 16 / 9,
      layoutSlots: [
        { x: 0, y: 0, width: 400, height: 225 },
        { x: 400, y: 0, width: 400, height: 225 },
        { x: 0, y: 225, width: 400, height: 225 },
        { x: 400, y: 225, width: 400, height: 225 },
      ],
    });
    render(<VideoBandsPanel />);
    fireEvent.click(screen.getByRole('switch', { name: 'Header' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Footer' }));
    const on = useEditorStore.getState();
    expect(on.videoHeader.height).toBe(90);
    expect(on.videoFooter.height).toBe(90);
    expect(on.layoutSlots[0]).toEqual({ x: 0, y: 90, width: 400, height: 135 });
    expect(on.layoutSlots[2]).toEqual({ x: 0, y: 225, width: 400, height: 135 });

    fireEvent.click(screen.getByRole('switch', { name: 'Header' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Footer' }));
    const off = useEditorStore.getState();
    expect(off.layoutSlots[0]).toEqual({ x: 0, y: 0, width: 400, height: 225 });
    expect(off.layoutSlots[2]).toEqual({ x: 0, y: 225, width: 400, height: 225 });
  });
});
