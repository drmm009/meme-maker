// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import type { AdminAccess, AdminTemplate } from './adminApi';

afterEach(() => {
  cleanup();
  vi.doUnmock('./adminApi');
  vi.doUnmock('./prepareMedia');
});

const LIST: AdminTemplate[] = [
  { id: 'clip-a-ab12', kind: 'video', name: 'Apun Hi Bhagwan Hai', category_id: 'desi', status: 'published', thumb_path: 'uploads/clip-a-ab12/thumb.webp', editorial_score: 150, created_at: '2026-12-10T10:00:00Z' },
  { id: 'pic-b-cd34', kind: 'image', name: 'Trollface', category_id: 'reaction', status: 'retired', thumb_path: 'uploads/pic-b-cd34/thumb.webp', editorial_score: 85, created_at: '2026-12-09T10:00:00Z' },
];

async function load(access: AdminAccess) {
  vi.resetModules();
  const api = {
    adminAccess: vi.fn(async () => access),
    listTemplates: vi.fn(async () => LIST),
    addTemplate: vi.fn(async (_row: Record<string, unknown>) => {}),
    changeTemplate: vi.fn(async () => {}),
    deleteTemplate: vi.fn(async (_id: string) => {}),
    uploadFile: vi.fn(async (_path: string, _file: Blob, onProgress?: (d: number) => void) => { onProgress?.(1); }),
  };
  const prepared = {
    kind: 'video' as const, media: new Blob(['v'], { type: 'video/mp4' }), mediaExt: 'mp4',
    thumb: new Blob(['t'], { type: 'image/webp' }), thumbExt: 'webp', width: 1280, height: 720, durationMs: 3200,
  };
  vi.doMock('./adminApi', () => api);
  vi.doMock('./prepareMedia', () => ({ prepareMedia: vi.fn(async () => prepared) }));
  const AdminPage = (await import('./AdminPage')).default;
  return { AdminPage, api };
}

describe('AdminPage', () => {
  it('asks someone signed out to sign in', async () => {
    const { AdminPage } = await load('signed-out');
    const onSignIn = vi.fn();
    render(<AdminPage onBack={() => {}} onSignIn={onSignIn} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in' }));
    expect(onSignIn).toHaveBeenCalled();
    expect(screen.queryByRole('form', { name: 'Add a template' })).toBeNull();
  });

  it('keeps out an account that is not an admin', async () => {
    const { AdminPage, api } = await load('not-admin');
    render(<AdminPage onBack={() => {}} onSignIn={() => {}} />);
    expect(await screen.findByText(/Your account isn't one/)).toBeTruthy();
    expect(api.listTemplates).not.toHaveBeenCalled();
  });

  it('lists the newest templates and hides or shows one', async () => {
    const { AdminPage, api } = await load('admin');
    render(<AdminPage onBack={() => {}} onSignIn={() => {}} />);
    expect(await screen.findByText('Apun Hi Bhagwan Hai')).toBeTruthy();
    expect(screen.getByText('Live')).toBeTruthy();
    expect(screen.getByText('Hidden')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Hide Apun Hi Bhagwan Hai' }));
    await waitFor(() => expect(api.changeTemplate).toHaveBeenCalledWith('clip-a-ab12', { status: 'retired' }));
    expect(await screen.findByRole('button', { name: 'Show Apun Hi Bhagwan Hai' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show Trollface' }));
    await waitFor(() => expect(api.changeTemplate).toHaveBeenCalledWith('pic-b-cd34', { status: 'published' }));
  });

  it('deletes a template only after asking, and takes it off the list', async () => {
    const { AdminPage, api } = await load('admin');
    render(<AdminPage onBack={() => {}} onSignIn={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Trollface' }));
    expect(api.deleteTemplate).not.toHaveBeenCalled();
    expect(screen.getByRole('group', { name: 'Delete Trollface?' }).textContent).toMatch(/Its picture goes too/);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('group', { name: 'Delete Trollface?' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Apun Hi Bhagwan Hai' }));
    expect(screen.getByRole('group', { name: 'Delete Apun Hi Bhagwan Hai?' }).textContent).toMatch(/Its clip goes too/);
    fireEvent.click(screen.getByRole('button', { name: 'Delete for good' }));
    await waitFor(() => expect(api.deleteTemplate).toHaveBeenCalledWith('clip-a-ab12'));
    await waitFor(() => expect(screen.queryByText('Apun Hi Bhagwan Hai')).toBeNull());
    expect(screen.getByText('Trollface')).toBeTruthy();
  });

  it('keeps a template on the list and says why when deleting fails', async () => {
    const { AdminPage, api } = await load('admin');
    api.deleteTemplate.mockRejectedValueOnce(new Error('Only an admin can delete templates.'));
    render(<AdminPage onBack={() => {}} onSignIn={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Trollface' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete for good' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Only an admin can delete templates.');
    expect(screen.getByText('Trollface')).toBeTruthy();
  });

  it('adds a clip: thumbnail and video to storage, then its row, published', async () => {
    const { AdminPage, api } = await load('admin');
    const { container } = render(<AdminPage onBack={() => {}} onSignIn={() => {}} />);
    await screen.findByRole('form', { name: 'Add a template' });
    const input = container.querySelector('input[type=file]') as HTMLInputElement;
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    fireEvent.change(input, { target: { files: [new File(['v'], 'kya-baat-hai.mp4', { type: 'video/mp4' })] } });
    expect((await screen.findByLabelText('Name') as HTMLInputElement).value).toBe('Kya Baat Hai');
    await screen.findByText('1280 × 720 · 3.2s');
    fireEvent.change(screen.getByLabelText('Where it shows'), { target: { value: 'featured' } });
    fireEvent.click(screen.getByRole('button', { name: /Publish/ }));
    expect(await screen.findByText(/Added “Kya Baat Hai”/)).toBeTruthy();
    const [thumbCall, mediaCall] = api.uploadFile.mock.calls;
    expect(thumbCall[0]).toMatch(/^uploads\/clip-kya-baat-hai-[a-z0-9]{4}\/thumb\.webp$/);
    expect(mediaCall[0]).toMatch(/^uploads\/clip-kya-baat-hai-[a-z0-9]{4}\/media\.mp4$/);
    const row = api.addTemplate.mock.calls[0][0] as Record<string, unknown>;
    expect(row).toMatchObject({ kind: 'video', name: 'Kya Baat Hai', category_id: 'desi', duration_ms: 3200, status: 'published', editorial_score: 120 });
    expect(row.media_path).toBe(mediaCall[0]);
    // The list is asked again, to show it.
    await waitFor(() => expect(api.listTemplates.mock.calls.length).toBeGreaterThan(1));
  });

  it('says what went wrong and keeps the pick when an upload fails', async () => {
    const { AdminPage, api } = await load('admin');
    api.uploadFile.mockRejectedValueOnce(new Error('Only an admin can add templates.'));
    const { container } = render(<AdminPage onBack={() => {}} onSignIn={() => {}} />);
    await screen.findByRole('form', { name: 'Add a template' });
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    fireEvent.change(container.querySelector('input[type=file]') as HTMLInputElement, { target: { files: [new File(['v'], 'clip.mp4', { type: 'video/mp4' })] } });
    await screen.findByText('1280 × 720 · 3.2s');
    fireEvent.click(screen.getByRole('button', { name: /Publish/ }));
    expect((await screen.findByRole('alert')).textContent).toBe('Only an admin can add templates.');
    expect(api.addTemplate).not.toHaveBeenCalled();
    expect((screen.getByRole('button', { name: /Publish/ }) as HTMLButtonElement).disabled).toBe(false);
  });
});
