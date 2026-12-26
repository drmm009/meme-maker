// End to end, the image editor on a phone, for what only a real browser shows: words staying on the picture through its
// sizes (and the size menu reachable over a tall one), Undo straight after a drag, and Download saving a file.
// Each test starts from an empty browser profile.
import { expect, test, type Page } from '@playwright/test';

// Home's first trending meme, opened in the image editor from its preview sheet, its first-run tour skipped.
async function openTrendingMeme(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /^Number 1:/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Edit this meme', exact: true }).click();
  const tour = page.getByRole('dialog', { name: 'Editor tour' });
  await page.getByRole('button', { name: 'Canvas', exact: true }).or(tour).first().waitFor();
  if (await tour.isVisible()) await tour.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Canvas', exact: true })).toBeVisible();
}

async function addText(page: Page, words: string) {
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await page.getByRole('button', { name: 'Add Text', exact: true }).click();
  // (Its starting words are selected: the first letter replaces them.)
  await page.keyboard.type(words);
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(chip(page, words)).toBeVisible();
}
const chip = (page: Page, words: string) => page.getByRole('button', { name: `Edit “${words}”`, exact: true });

interface Box { x: number; y: number; w: number; h: number }
// The canvas in its own pixels, and where the selected layer is on it.
const canvas = (page: Page) => page.evaluate(() => {
  const c = document.querySelector('.meme-canvas') as HTMLCanvasElement & { activeLayerBox?: Box };
  const { x, y, w, h } = c.activeLayerBox ?? { x: 0, y: 0, w: 0, h: 0 };
  return { w: c.width, h: c.height, text: { x, y, w, h } };
});

// The sizes are a row above the canvas, or with a tall canvas a menu in the header.
async function pickSize(page: Page, size: string) {
  const menu = page.getByRole('button', { name: /^Canvas size/ });
  const row = page.getByRole('radio', { name: size });
  await menu.or(row).first().waitFor();
  if (await menu.isVisible()) {
    await menu.click();
    await page.getByRole('menuitemradio', { name: size }).click();
  } else {
    await row.click();
  }
}

test('words stay on the picture through its sizes, and come back to where they were', async ({ page }) => {
  await openTrendingMeme(page);
  await addText(page, 'STAY HERE');
  const first = await canvas(page);
  expect(first.text.w).toBeGreaterThan(0);

  // A tall canvas has the whole picture across its middle.
  await pickSize(page, '9:16');
  await expect.poll(async () => { const c = await canvas(page); return +(c.w / c.h).toFixed(2); }).toBe(0.56);
  const tall = await canvas(page);
  const pictureH = tall.w * (first.h / first.w);
  expect(tall.text.x / tall.w).toBeCloseTo(first.text.x / first.w, 1);
  expect((tall.text.y - (tall.h - pictureH) / 2) / pictureH).toBeCloseTo(first.text.y / first.h, 1);
  expect(tall.text.w / tall.w).toBeCloseTo(first.text.w / first.w, 1);

  // The sizes are in the header's menu now, which opens over the canvas.
  await expect(page.getByRole('button', { name: /^Canvas size/ })).toBeVisible();
  await pickSize(page, 'Original');
  await expect.poll(() => canvas(page)).toEqual(first);
});

test('Undo straight after a drag takes back the drag, not the words', async ({ page }) => {
  await openTrendingMeme(page);
  await addText(page, 'KEEP THESE');
  const before = await canvas(page);
  const shown = (await page.locator('.meme-canvas').boundingBox())!;
  const k = shown.width / before.w;
  const at = { x: shown.x + before.text.x * k, y: shown.y + before.text.y * k };
  const down = before.text.y < before.h / 2 ? 1 : -1;
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x, at.y + down * 30, { steps: 5 });
  await page.mouse.move(at.x, at.y + down * 60, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => Math.abs((await canvas(page)).text.y - before.text.y) * k).toBeGreaterThan(40);
  await page.getByRole('button', { name: /^Undo/ }).click();
  await expect.poll(async () => (await canvas(page)).text.y).toBeCloseTo(before.text.y, 0);
  await expect(chip(page, 'KEEP THESE')).toBeVisible();
});

test('Download saves a file under the name given', async ({ page }) => {
  await openTrendingMeme(page);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Export' });
  await sheet.getByRole('textbox', { name: 'Meme name' }).fill('My first meme');
  const [file] = await Promise.all([page.waitForEvent('download'), sheet.getByRole('button', { name: 'Download', exact: true }).click()]);
  expect(file.suggestedFilename()).toBe('My first meme.png');
});
