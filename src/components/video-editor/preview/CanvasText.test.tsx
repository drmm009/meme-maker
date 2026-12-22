// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { TextClip } from '../../../model/videoProject';

// Taps on a video text (CanvasText): Konva, the text painter and the drag/pinch and playback hooks
// replaced with plain stand-ins (the picture a button), so the tap's own rules are what's tested.
// Other test files load these modules, so they are mocked for this file's own imports.
const MOCKED = ['konva', 'react-konva', '../../../utils/textBitmap', './useTextGestures', './useTextPlayback'];
let CanvasText: typeof import('./CanvasText').default;
// The stand-in Konva Image's props.
type FakeImageProps = { id: string; onClick?: () => void; onTap?: () => void };

beforeAll(async () => {
  vi.resetModules();
  vi.doMock('konva', () => ({ default: { pixelRatio: 1 } }));
  vi.doMock('react-konva', () => ({
    Image: ({ id, onClick, onTap }: FakeImageProps) => (
      <button type="button" data-testid={id} onClick={onClick} onTouchEnd={onTap}>text</button>
    ),
    Group: ({ children }: { children?: ReactNode }) => <>{children}</>,
    Transformer: () => <span data-testid="selection" />,
    Line: () => null,
  }));
  vi.doMock('../../../utils/textBitmap', () => ({
    textBitmap: () => ({ boxX: 0, boxY: 0, boxWidth: 100, boxHeight: 40 }),
    textImageAttrs: () => ({}),
    onTextFontsLoaded: () => () => {},
  }));
  vi.doMock('./useTextGestures', () => ({
    useTextGestures: () => ({ liveRef: { current: null }, guides: null, handlers: {}, boundBoxFunc: undefined, anchorDragBoundFunc: undefined }),
  }));
  vi.doMock('./useTextPlayback', () => ({ useTextPlayback: () => {} }));
  ({ default: CanvasText } = await import('./CanvasText'));
});

afterAll(() => {
  MOCKED.forEach((m) => vi.doUnmock(m));
  vi.resetModules();
});

afterEach(cleanup);

const item = { id: 't1', type: 'text', text: 'WHEN THE', start: 0, duration: 3 } as unknown as TextClip;

const show = (isSelected: boolean) => {
  const onSelect = vi.fn();
  const onEditStart = vi.fn();
  render(<CanvasText item={item} isSelected={isSelected} onSelect={onSelect} onEditStart={onEditStart} onChange={() => {}} canvasDimensions={{ width: 800, height: 800 }} />);
  return { onSelect, onEditStart, picture: screen.getByTestId('text-t1') };
};

describe('CanvasText', () => {
  it('selects a text on a tap, without opening it for writing', () => {
    const { onSelect, onEditStart, picture } = show(false);
    expect(screen.queryByTestId('selection')).toBeNull();
    fireEvent.click(picture);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onEditStart).not.toHaveBeenCalled();
  });

  it('opens the text already selected in the writing mode on a tap (a finger tap as a click)', () => {
    const { onSelect, onEditStart, picture } = show(true);
    expect(screen.getByTestId('selection')).toBeTruthy();
    fireEvent.touchEnd(picture);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onEditStart).toHaveBeenCalledWith(item);
  });
});
