// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import BottomDock from './BottomDock';

afterEach(cleanup);

describe('BottomDock', () => {
  it('has the pages, marks the one showing, and reads My Studio’s count after its name', () => {
    const onGo = vi.fn();
    const { container } = render(<BottomDock view="explore" saved={3} onGo={onGo} onCreate={() => {}} />);
    const tabs = within(container.querySelector<HTMLElement>('.dock-bar')!).getAllByRole('button');
    expect(tabs.map((t) => t.textContent)).toEqual(['Home', 'Explore', 'My Studio3']);
    expect(tabs.map((t) => t.getAttribute('aria-current'))).toEqual([null, 'page', null]);
    fireEvent.click(tabs[2]);
    expect(onGo).toHaveBeenCalledWith('gallery');
  });

  it('opens the Creator from the +, and counts nothing when nothing is saved', () => {
    const onCreate = vi.fn();
    const { container } = render(<BottomDock view="templates" saved={0} onGo={() => {}} onCreate={onCreate} />);
    expect(container.querySelector('.dock-count-badge')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Create a meme' }));
    expect(onCreate).toHaveBeenCalledTimes(1);
  });
});
