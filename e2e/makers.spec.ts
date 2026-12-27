// End to end, the makers on a phone, for what only a real browser shows: a clip made into a GIF that another reader can
// play, with no video engine downloaded for it; work kept for coming back to; a photo changed, and one that can't be
// opened; and the AI out of reach. Each test starts from an empty browser profile.
import { readFile } from 'node:fs/promises';
import { GifReader } from 'omggif';
import { expect, test } from '@playwright/test';

// Two seconds, red then blue (VP8, which every browser the tests run in can play).
const CLIP = 'e2e/fixtures/clip.webm';
const photo = (name: string, color: string) => ({
  name: `${name}.svg`,
  mimeType: 'image/svg+xml',
  buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="${color}"/></svg>`),
});

test('a clip becomes a GIF with its caption, and is there to carry on with after Back', async ({ page }) => {
  const engine: string[] = [];
  page.on('request', (r) => { if (/ffmpeg-core/.test(r.url())) engine.push(r.url()); });
  await page.goto('/');
  await page.getByRole('button', { name: 'GIF maker', exact: true }).click();
  await page.getByLabel('Choose a video').setInputFiles(CLIP);
  await expect(page.getByRole('slider', { name: 'Clip end' })).toHaveAttribute('aria-valuenow', '2');
  await page.getByLabel('Caption', { exact: true }).fill('mondays');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Your GIF' });
  await expect(sheet).toBeVisible({ timeout: 30000 });

  const [download] = await Promise.all([page.waitForEvent('download'), sheet.getByRole('button', { name: 'Download' }).click()]);
  expect(download.suggestedFilename()).toBe('mondays.gif');
  const gif = new GifReader(await readFile(await download.path()));
  expect(gif.loopCount()).toBe(0);
  const pixels = new Uint8ClampedArray(gif.width * gif.height * 4);
  const looks: { ms: number; color: string }[] = [];
  for (let i = 0; i < gif.numFrames(); i++) {
    gif.decodeAndBlitFrameRGBA(i, pixels);
    // Near the bottom left, clear of the caption.
    const at = (Math.floor(gif.height * 0.9) * gif.width + 4) * 4;
    looks.push({ ms: gif.frameInfo(i).delay * 10, color: pixels[at] > 150 ? 'red' : pixels[at + 2] > 150 ? 'blue' : 'other' });
  }
  const shown = (color: string) => looks.filter((l) => l.color === color).reduce((ms, l) => ms + l.ms, 0);
  expect(looks.reduce((ms, l) => ms + l.ms, 0)).toBeGreaterThan(1900);
  // The last colour never moves: it must be there all the same, and for as long.
  expect(Math.abs(shown('red') - 1000)).toBeLessThan(200);
  expect(Math.abs(shown('blue') - 1000)).toBeLessThan(200);
  expect(engine).toEqual([]);

  await sheet.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Restore' }).click();
  await expect(page.getByLabel('Caption', { exact: true })).toHaveValue('mondays');
});

test('a sticker has one photo, the last one picked, and says when one can’t be opened', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Stickers', exact: true }).click();
  await page.getByLabel('Upload a photo').setInputFiles(photo('one', 'red'));
  const shown = page.getByRole('img', { name: 'Your photo' });
  await expect(shown).toBeVisible();
  const first = await shown.getAttribute('src');
  await page.getByLabel('Change the photo').setInputFiles(photo('two', 'blue'));
  await expect(shown).not.toHaveAttribute('src', first ?? '');
  const second = await shown.getAttribute('src');
  await page.getByLabel('Change the photo').setInputFiles({ name: 'holiday.heic', mimeType: 'image/heic', buffer: Buffer.from('not a picture') });
  await expect(page.getByText('That photo can’t be opened here. Try a JPG or PNG.')).toBeVisible();
  await expect(shown).toHaveAttribute('src', second ?? '');
  // Removed, there is none left under it.
  await page.getByRole('button', { name: 'Remove the photo' }).click();
  await expect(page.getByLabel('Upload a photo')).toBeAttached();
});

test('with the AI out of reach the captions say they are ready-made, and the meme is kept', async ({ page }) => {
  await page.route('**/ai/captions', (route) => route.abort());
  await page.goto('/');
  await page.getByRole('button', { name: 'AI meme', exact: true }).click();
  await page.getByLabel('Upload a photo').setInputFiles(photo('mine', 'green'));
  await expect(page.getByRole('button', { name: 'Meme: Your photo' })).toBeVisible();
  await page.getByRole('button', { name: 'Generate captions' }).click();
  await expect(page.getByText('so these captions are ready-made')).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole('radiogroup', { name: 'AI captions' }).getByRole('radio')).toHaveCount(4);
  // Nothing on it changed by hand, and still there after a reload.
  await page.waitForTimeout(1500);
  await page.reload();
  await page.getByRole('button', { name: 'Restore' }).click();
  await expect(page.getByRole('radiogroup', { name: 'AI captions' }).getByRole('radio')).toHaveCount(4);
});
