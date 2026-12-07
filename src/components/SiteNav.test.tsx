// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import SiteNav from './SiteNav';

afterEach(cleanup);

describe('SiteNav', () => {
  it('links to every page, marks the one showing and counts the saves', () => {
    const onGo = vi.fn();
    render(<SiteNav current="explore" saved={3} onGo={onGo} />);
    const links = within(screen.getByRole('navigation', { name: 'Pages' })).getAllByRole('button');
    expect(links.map((l) => l.textContent)).toEqual(['Home', 'Explore', 'Builder', 'Social', 'My Studio3']);
    expect(links.filter((l) => l.getAttribute('aria-current') === 'page').map((l) => l.textContent)).toEqual(['Explore']);
    fireEvent.click(links[2]);
    expect(onGo).toHaveBeenCalledWith('builder');
  });

  it('has no count with nothing saved', () => {
    render(<SiteNav current="templates" saved={0} onGo={() => {}} />);
    expect(screen.getByRole('button', { name: 'My Studio' }).textContent).toBe('My Studio');
  });
});
