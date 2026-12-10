// End to end, in a real browser: an image draft saved, offered again after a reload and restored;
// and a video exported as a GIF (FFmpeg) and as an MP4 (WebCodecs where the browser can encode,
// else FFmpeg). Each test starts from an empty browser profile.
import { expect, test, type Page } from '@playwright/test';

// The image editor's current draft (memeDraftStore: meme-creator-image / drafts / 'current'):
// its template's name and how many captions it has, or null.
const savedDraft = (page: Page) => page.evaluate(() => new Promise<{ name: string; captions: number } | null>((resolve) => {
  const req = indexedDB.open('meme-creator-image', 2);
  req.onerror = () => resolve(null);
  req.onsuccess = () => {
    const db = req.result;
    if (!db.objectStoreNames.contains('drafts')) { db.close(); resolve(null); return; }
    const get = db.transaction('drafts').objectStore('drafts').get('current');
    get.onsuccess = () => {
      const d = get.result;
      db.close();
      resolve(d ? { name: d.document?.activeTemplate?.name ?? '', captions: (d.document?.captions ?? []).length } : null);
    };
    get.onerror = () => { db.close(); resolve(null); };
  };
}));

// Home's first trending meme, opened in the image editor from its preview sheet (its first-run tour
// skipped, as a new visitor would).
async function openTrendingMeme(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /^Number 1:/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Edit this meme', exact: true }).click();
  const tour = page.getByRole('dialog', { name: 'Editor tour' });
  await page.getByRole('button', { name: 'Canvas', exact: true }).or(tour).first().waitFor();
  if (await tour.isVisible()) await tour.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Canvas', exact: true })).toBeVisible();
}

async function addText(page: Page) {
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await page.getByRole('button', { name: 'Add Text', exact: true }).click();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
}

test('an image draft is saved, offered after a reload, and restored', async ({ page }) => {
  await openTrendingMeme(page);
  await addText(page);
  // Saved a second after the edit.
  await expect.poll(() => savedDraft(page)).not.toBeNull();
  const first = await savedDraft(page);
  expect(first?.captions).toBeGreaterThan(0);

  await page.reload();
  await openTrendingMeme(page);
  const offer = page.getByRole('status').filter({ hasText: 'Continue editing?' });
  await expect(offer).toBeVisible();
  if (first?.name) await expect(offer).toContainText(first.name);
  await offer.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(offer).toBeHidden();

  // The restored meme carries on: another caption on top of the restored ones.
  await addText(page);
  await expect.poll(async () => (await savedDraft(page))?.captions).toBe((first?.captions ?? 0) + 1);
});

// The video editor with one photo (Photo > Templates' first meme picture) on its timeline.
async function videoWithPhoto(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Meme video', exact: true }).click();
  const tools = page.getByRole('toolbar', { name: 'Add tools' });
  await tools.getByRole('button', { name: 'Photo', exact: true }).click();
  await page.locator('.ui-sheet .vt-source', { hasText: 'Templates' }).click();
  await page.locator('.ui-sheet .ie-browse-item.ie-card').first().click();
  await expect(page.locator('.vt-clip--image')).toHaveCount(1);
}

async function exportAs(page: Page, format: 'GIF' | 'Video') {
  // A library sheet may still be open over the top bar.
  const close = page.getByRole('button', { name: /^Close / });
  if (await close.count()) await close.first().click();
  await page.locator('.vt-editor').getByRole('button', { name: 'Export', exact: true }).click();
  const sheet = page.locator('.vt-export-layer');
  await sheet.getByRole('radio', { name: format, exact: true }).click();
  await sheet.getByRole('button', { name: format === 'GIF' ? 'Export GIF' : 'Export video', exact: true }).click();
}

test('a video exports as a GIF', async ({ page }) => {
  await videoWithPhoto(page);
  await exportAs(page, 'GIF');
  const gif = page.locator('.vt-ready-preview img');
  await expect(gif).toHaveAttribute('src', /^blob:/, { timeout: 150_000 });
  const size = await gif.evaluate((img: HTMLImageElement) => fetch(img.src).then((r) => r.blob()).then((b) => ({ type: b.type, bytes: b.size })));
  expect(size.type).toBe('image/gif');
  expect(size.bytes).toBeGreaterThan(1000);
});

test('a video exports as an MP4', async ({ page }) => {
  await videoWithPhoto(page);
  await exportAs(page, 'Video');
  const video = page.locator('.vt-ready-preview video');
  await expect(video).toHaveAttribute('src', /^blob:/, { timeout: 150_000 });
  const out = await video.evaluate((v: HTMLVideoElement) => fetch(v.src).then((r) => r.blob()).then((b) => ({ type: b.type, bytes: b.size })));
  expect(out.type).toMatch(/^video\//);
  expect(out.bytes).toBeGreaterThan(1000);
});
