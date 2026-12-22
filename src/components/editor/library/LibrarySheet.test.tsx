// @vitest-environment jsdom
// The Library sheet's My memes tab: deleting or renaming a saved meme says so when the device's
// storage refuses it, as saving does.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import LibrarySheet from './LibrarySheet';
import { createEditorUiStore, EditorUiStoreContext } from '../store/useEditorUiStore';
import type { EditorActions } from '../panels/selection';
import type { MemeProjectSummary } from '../../../utils/memeDraftStore';

afterEach(cleanup);

const PROJECT = { id: 'project-1', kind: 'project', name: 'Monday', savedAt: Date.parse('2026-12-01'), thumb: '' } as MemeProjectSummary;

function open(actions: Partial<EditorActions>) {
  const ui = createEditorUiStore(null);
  ui.getState().setLibraryTab('saved');
  render(
    <EditorUiStoreContext.Provider value={ui}>
      <LibrarySheet
        actions={{ memeName: () => 'My meme', listProjects: async () => [PROJECT], ...actions } as unknown as EditorActions}
        onClose={() => {}}
      />
    </EditorUiStoreContext.Provider>
  );
}

const refused = () => Promise.reject(new DOMException('The quota has been exceeded.', 'QuotaExceededError'));

describe('LibrarySheet, My memes', () => {
  it('says so when a saved meme could not be deleted, and keeps it listed', async () => {
    open({ handleDeleteProject: vi.fn(refused) });
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Monday' }));
    expect((await screen.findByRole('status')).textContent).toBe('Could not delete "Monday" here (private browsing, or the device is full).');
    expect(screen.getByRole('button', { name: 'Open Monday' })).toBeTruthy();
  });

  it('says so when a saved meme could not be renamed, and keeps its name', async () => {
    const handleRenameProject = vi.fn(refused);
    open({ handleRenameProject });
    fireEvent.click(await screen.findByRole('button', { name: 'Rename Monday' }));
    const field = screen.getByLabelText('New name for Monday');
    fireEvent.change(field, { target: { value: 'Tuesday' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() => expect(handleRenameProject).toHaveBeenCalledWith('project-1', 'Tuesday'));
    expect((await screen.findByRole('status')).textContent).toBe('Could not rename "Monday" here (private browsing, or the device is full).');
    expect(screen.getByRole('button', { name: 'Open Monday' })).toBeTruthy();
  });

  it('lists the saves again after a delete that works, with no note', async () => {
    let list = [PROJECT];
    open({
      listProjects: async () => list,
      handleDeleteProject: vi.fn(async () => { list = []; }),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Monday' }));
    expect(await screen.findByText('Saved projects show up here.')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
