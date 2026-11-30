// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import DraftOffer from './DraftOffer';

afterEach(cleanup);

describe('DraftOffer', () => {
  it('offers the last draft, and the older ones kept before it under "+N older"', () => {
    const onRestore = vi.fn();
    const onRestoreOlder = vi.fn();
    render(
      <DraftOffer
        title="Continue editing?"
        details={['Drake', '2 h ago']}
        onRestore={onRestore}
        onDismiss={() => {}}
        older={[{ id: 'recent-current-1', details: ['Doge', '1 d ago'] }, { id: 'recent-current-0', details: ['Chad', '3 d ago'] }]}
        onRestoreOlder={onRestoreOlder}
      />,
    );
    expect(screen.getByText('Drake · 2 h ago')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
    expect(onRestore).toHaveBeenCalled();

    expect(screen.queryByRole('list', { name: 'Older drafts' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /\+2 older/ }));
    const rows = screen.getByRole('list', { name: 'Older drafts' }).querySelectorAll('li');
    expect([...rows].map((r) => r.querySelector('span')?.textContent)).toEqual(['Doge · 1 d ago', 'Chad · 3 d ago']);
    fireEvent.click(rows[1].querySelector('button') as HTMLButtonElement);
    expect(onRestoreOlder).toHaveBeenCalledWith('recent-current-0');
  });

  it('has no "older" without older drafts', () => {
    render(<DraftOffer title="Continue editing?" details={['2 clips']} onRestore={() => {}} onDismiss={() => {}} />);
    expect(screen.queryByRole('button', { name: /older/ })).toBeNull();
  });

  it("deletes an older draft only after its bin's Delete", () => {
    const onDeleteOlder = vi.fn();
    render(
      <DraftOffer
        title="Continue editing?"
        details={['Drake', '2 h ago']}
        onRestore={() => {}}
        onDismiss={() => {}}
        older={[{ id: 'recent-current-1', details: ['Doge', '1 d ago'] }]}
        onRestoreOlder={() => {}}
        onDeleteOlder={onDeleteOlder}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /\+1 older/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete Doge · 1 d ago' }));
    expect(onDeleteOlder).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDeleteOlder).toHaveBeenCalledWith('recent-current-1');
  });
});
