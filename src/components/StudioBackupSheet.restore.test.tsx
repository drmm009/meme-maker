// @vitest-environment jsdom
// The Backup sheet's Restore, with restoreStudio stubbed: what it says when a restore works, when
// the device runs out of space part way or at once, and when My Studio lists what came back.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const restore = vi.fn<(file: Blob) => Promise<number>>();
vi.mock('../utils/studioBackupStore', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils/studioBackupStore')>()),
  restoreStudio: (file: Blob) => restore(file),
}));

let StudioBackupSheet: typeof import('./StudioBackupSheet').default;
let RestoreError: typeof import('../utils/studioBackupStore').RestoreError;

beforeAll(async () => {
  vi.resetModules();
  ({ default: StudioBackupSheet } = await import('./StudioBackupSheet'));
  ({ RestoreError } = await import('../utils/studioBackupStore'));
});

afterEach(() => {
  cleanup();
  restore.mockReset();
});

async function restoreFile(onRestored = vi.fn()) {
  const { container } = render(<StudioBackupSheet open onClose={() => {}} saveCount={0} onRestored={onRestored} />);
  const input = container.ownerDocument.querySelector<HTMLInputElement>('input[type="file"]')!;
  fireEvent.change(input, { target: { files: [new File(['x'], 'memelime-backup.memestudio')] } });
  await screen.findByText((text) => text !== '' && !text.startsWith('Restoring'), { selector: '[role="status"]' });
  return { onRestored, status: screen.getByRole('status').textContent };
}

describe('StudioBackupSheet restore', () => {
  it('says how many saves came back and lists them', async () => {
    restore.mockResolvedValue(3);
    const { onRestored, status } = await restoreFile();
    expect(status).toBe('Restored 3 saves.');
    expect(onRestored).toHaveBeenCalledTimes(1);
  });

  it('says the device is out of space when nothing fits', async () => {
    restore.mockRejectedValue(new RestoreError(0, true, new Error('quota')));
    const { onRestored, status } = await restoreFile();
    expect(status).toMatch(/isn't room on this device/);
    expect(status).toMatch(/free up some space/i);
    expect(onRestored).not.toHaveBeenCalled();
  });

  it('lists the saves that went in when the videos did not fit, and says so', async () => {
    restore.mockRejectedValue(new RestoreError(2, true, new Error('quota')));
    const { onRestored, status } = await restoreFile();
    expect(status).toMatch(/^Restored 2 saves, but the videos didn't fit/);
    expect(onRestored).toHaveBeenCalledTimes(1);
  });

  it('asks to try again after another storage failure, listing what did go in', async () => {
    restore.mockRejectedValue(new RestoreError(1, false, new Error('broke')));
    const { onRestored, status } = await restoreFile();
    expect(status).toMatch(/^Restored 1 save, but the videos could not be restored/);
    expect(onRestored).toHaveBeenCalledTimes(1);
  });
});
