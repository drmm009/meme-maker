// End to end, Choose Canvas Layout on a phone, for what only a real browser shows: moving along the stage picks, a pick
// moves the stage, a shape changes the canvas about its middle, and what is picked opens in the editor, with Back
// returning to it. The test starts from an empty browser profile.
import { expect, test, type Page } from '@playwright/test';

const tile = (page: Page, name: string) => page.getByRole('radiogroup', { name: 'Layout' }).getByRole('radio', { name, exact: true });
// The canvas in the middle of the stage: its name, how far off the middle it is, and its width over its height.
const canvas = (page: Page) => page.evaluate(() => {
  const stage = document.querySelector('.cls-view')!.getBoundingClientRect();
  const item = document.querySelector('.cls-item.is-on')!;
  const box = item.querySelector('.cls-canvas')!.getBoundingClientRect();
  return { name: item.querySelector('.cls-plaque b')!.textContent, off: Math.abs(box.left + box.width / 2 - stage.left - stage.width / 2), shape: box.width / box.height };
});

test('a layout is picked on the stage or by its tile, shaped, opened, and still there after Back', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^(Create Now|Start creating)$/ }).last().click();
  await page.locator('.cs-card').first().click();
  await expect(tile(page, 'Blank')).toHaveAttribute('aria-checked', 'true');

  // The stage, a picture of what the tiles say, is no stop for Tab: from Image or Video to the shapes.
  await page.getByRole('radio', { name: 'Image', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('radio', { name: 'Square 1:1' })).toBeFocused();

  // Along the stage by a finger's width or so: the next one (works in both Chromium and mobile WebKit).
  const view = page.locator('.cls-view');
  await view.dispatchEvent('touchstart');
  await view.evaluate((node) => {
    const first = node.children[0] as HTMLElement;
    node.scrollLeft += first.offsetWidth;
    node.dispatchEvent(new Event('scroll'));
  });
  await view.dispatchEvent('touchend');
  await expect(tile(page, 'Top bar')).toHaveAttribute('aria-checked', 'true');

  // A tile far along: the stage goes there.
  await tile(page, 'Four photos').click();
  await expect.poll(async () => (await canvas(page)).off).toBeLessThan(3);
  expect((await canvas(page)).name).toBe('Four photos');
  await page.getByRole('radio', { name: 'Story 9:16' }).click();
  await expect.poll(async () => (await canvas(page)).shape).toBeCloseTo(9 / 16, 2);
  await expect.poll(async () => (await canvas(page)).off).toBeLessThan(3);
  await expect(tile(page, 'Four photos')).toHaveAttribute('aria-checked', 'true');

  await page.getByRole('button', { name: 'Use this layout' }).click();
  // The editor, its first-run tour skipped.
  await page.getByRole('dialog', { name: 'Editor tour' }).getByRole('button', { name: 'Skip', exact: true }).click({ timeout: 30000 });
  const meme = page.locator('.meme-canvas');
  await expect.poll(async () => { const box = await meme.boundingBox(); return box!.width / box!.height; }).toBeCloseTo(9 / 16, 1);
  await page.getByRole('button', { name: 'Back', exact: true }).first().click();
  await expect(tile(page, 'Four photos')).toHaveAttribute('aria-checked', 'true');
  await expect.poll(async () => (await canvas(page)).off).toBeLessThan(3);

  // Its own Back leaves for the page it was opened from.
  await page.getByRole('button', { name: 'Back', exact: true }).first().click();
  await expect(page.getByRole('navigation', { name: 'Pages' })).toBeVisible();
});
