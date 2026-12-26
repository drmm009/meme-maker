// @vitest-environment jsdom
// The key under a picked tab follows the tab's own width, not just the row's: when the app's font
// arrives late, a tab grows while the row stays the same size.
import { act, cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import useSlidingKey from './useSlidingKey';

const widths = new Map<string, number>();
let observed: Element[] = [];
let callback: (() => void) | null = null;
const realObserver = globalThis.ResizeObserver;
const realWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');

class FakeObserver {
  constructor(cb: () => void) {
    callback = cb;
  }
  observe(el: Element) {
    observed.push(el);
  }
  disconnect() {}
  unobserve() {}
}

function Row() {
  const ref = useRef<HTMLDivElement>(null);
  useSlidingKey(ref, 'b');
  return (
    <div ref={ref} data-w="row">
      <button type="button" data-w="a" aria-selected="false">A</button>
      <button type="button" data-w="b" aria-selected="true">Trending</button>
    </div>
  );
}

describe('useSlidingKey', () => {
  beforeEach(() => {
    observed = [];
    callback = null;
    widths.clear();
    widths.set('row', 300).set('a', 40).set('b', 60);
    globalThis.ResizeObserver = FakeObserver as unknown as typeof ResizeObserver;
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
      configurable: true,
      get(this: HTMLElement) { return widths.get(this.dataset.w ?? '') ?? 0; },
    });
  });

  afterEach(() => {
    cleanup();
    globalThis.ResizeObserver = realObserver;
    if (realWidth) Object.defineProperty(HTMLElement.prototype, 'offsetWidth', realWidth);
  });

  it('watches each tab, and widens the key when the picked tab grows', () => {
    const { container } = render(<Row />);
    const row = container.querySelector<HTMLElement>('[data-w="row"]')!;
    expect(observed).toContain(container.querySelector('[data-w="b"]'));

    // The entrance waits two frames; end it, then grow the tab as a late font would.
    act(() => callback?.());
    widths.set('b', 91);
    act(() => callback?.());
    expect(row.style.getPropertyValue('--ios-key-w')).toBe('91px');
  });
});
