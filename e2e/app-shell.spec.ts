// End to end, the app shell (App.tsx and src/app/): the dock's pages and Back through them, the
// template preview and sign-in sheets as history entries of their own, the makers' links, the
// editor's Back, the theme and notifications kept across a reload, and a meme saved to My Studio.
// Each test starts from an empty browser profile.
import { expect, test, type Locator, type Page } from '@playwright/test';

const dock = (page: Page) => page.locator('nav.floating-island-dock');
const activeTab = (page: Page) => dock(page).locator('.dock-nav-item.active');
const go = (page: Page, tab: string) => dock(page).getByRole('button', { name: tab }).click();
const header = (page: Page) => page.locator('header.app-header');

async function openHome(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Trending Memes' })).toBeVisible();
}

// The image editor, once it is open (its tour skipped).
async function inEditor(page: Page) {
  const tour = page.getByRole('dialog', { name: 'Editor tour' });
  await page.getByRole('button', { name: 'Canvas', exact: true }).or(tour).first().waitFor();
  if (await tour.isVisible()) await tour.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Canvas', exact: true })).toBeVisible();
}

// Escape, closing a sheet. One that loads on demand listens for it only a moment after it shows, so an
// early press is made again.
async function escapeCloses(page: Page, sheet: Locator) {
  await expect(async () => {
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden({ timeout: 1_000 });
  }).toPass();
}

// Home's first trending meme, opened from its preview sheet into the editor.
async function openTrendingMeme(page: Page) {
  await page.getByRole('button', { name: /^Number 1:/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Edit this meme', exact: true }).click();
  await inEditor(page);
}

test('the dock moves between pages, and Back retraces them', async ({ page }) => {
  await openHome(page);
  await expect(activeTab(page)).toHaveText(/Home/);

  await go(page, 'Explore');
  await expect(activeTab(page)).toHaveText(/Explore/);
  await go(page, 'My Studio');
  await expect(page.getByRole('heading', { name: 'My Studio', exact: true })).toBeVisible();
  // On a phone, these pages hide the site header.
  await expect(header(page)).toBeHidden();

  await page.goBack();
  await expect(activeTab(page)).toHaveText(/Explore/);
  await page.goBack();
  await expect(activeTab(page)).toHaveText(/Home/);
  await expect(header(page)).toBeVisible();
});

test('Back closes the template preview, then the editor returns to Home', async ({ page }) => {
  await openHome(page);
  await page.getByRole('button', { name: /^Number 1:/ }).click();
  const preview = page.getByRole('dialog').filter({ has: page.getByRole('button', { name: 'Edit this meme' }) });
  await expect(preview).toBeVisible();
  await page.goBack();
  await expect(preview).toBeHidden();
  await expect(activeTab(page)).toHaveText(/Home/);

  await openTrendingMeme(page);
  await expect(dock(page)).toBeHidden();
  await expect(header(page)).toBeHidden();
  await page.getByRole('button', { name: 'Back', exact: true }).first().click();
  await expect(activeTab(page)).toHaveText(/Home/);

  // Back from Home after the editor: the editor again (its own history entry).
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Canvas', exact: true })).toBeVisible();
});

test('a finished meme opens in the editor from Home, and See all shows the rest on Explore', async ({ page }) => {
  await openHome(page);
  const row = page.getByRole('region', { name: 'Remix a meme' });
  await row.getByRole('button', { name: /^Remix Gym day one energy/ }).click();
  await inEditor(page);
  await page.getByRole('button', { name: 'Back', exact: true }).first().click();
  await expect(activeTab(page)).toHaveText(/Home/);

  await row.getByRole('button', { name: 'See all Remix a meme' }).click();
  await expect(activeTab(page)).toHaveText(/Explore/);
  await expect(page.getByRole('tab', { name: 'Remix', exact: true })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: /^Remix How to center a div/ }).click();
  await inEditor(page);
  // Back to Explore, where it was opened from.
  await page.getByRole('button', { name: 'Back', exact: true }).first().click();
  await expect(activeTab(page)).toHaveText(/Explore/);
});

test("a maker's link opens that maker, and its Back goes Home", async ({ page }) => {
  await page.goto('/#/stickers');
  await expect(page.getByRole('heading', { name: 'Sticker Studio' })).toBeVisible();
  await expect(page).toHaveURL(/#\/stickers$/);
  await page.getByRole('button', { name: 'Back', exact: true }).first().click();
  await expect(activeTab(page)).toHaveText(/Home/);
  await expect(page).not.toHaveURL(/#/);

  // Typed into the address bar while the app is open.
  await page.evaluate(() => { location.hash = '#/ai-meme'; });
  await expect(page.getByText('AI Meme Studio').first()).toBeVisible();

  // Opened afresh on the GIF maker's link.
  await page.goto('about:blank');
  await page.goto('/#/gif');
  await expect(page.getByRole('heading', { name: 'GIF Studio' })).toBeVisible();
  await expect(dock(page)).toBeHidden();
  await expect(page).toHaveURL(/#\/gif$/);
});

test('the sign-in sheet opens from the header and closes with Back', async ({ page }) => {
  await openHome(page);
  await header(page).getByRole('button', { name: 'Account' }).click();
  const sheet = page.getByRole('dialog').filter({ hasText: /sign in/i });
  await expect(sheet).toBeVisible();
  await page.goBack();
  await expect(sheet).toBeHidden();
  await expect(activeTab(page)).toHaveText(/Home/);
});

test('the theme and read notifications are kept after a reload', async ({ page }) => {
  await openHome(page);
  const html = page.locator('html');
  const theme = await html.getAttribute('data-theme');
  await header(page).getByRole('button', { name: 'Toggle theme' }).click();
  const flipped = theme === 'light' ? 'dark' : 'light';
  await expect(html).toHaveAttribute('data-theme', flipped);

  const dot = header(page).locator('.notif-dot');
  await expect(dot).toBeVisible();
  await header(page).getByRole('button', { name: 'Notifications' }).click();
  await page.getByRole('button', { name: 'Mark all read' }).click();
  await page.getByRole('button', { name: 'Close notifications' }).click();
  await expect(dot).toBeHidden();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Trending Memes' })).toBeVisible();
  await expect(html).toHaveAttribute('data-theme', flipped);
  await expect(dot).toBeHidden();
});

test('a meme saved from the editor is in My Studio, counted on the dock, and kept after a reload', async ({ page }) => {
  await openHome(page);
  await openTrendingMeme(page);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByRole('button', { name: 'Save to Gallery' }).first().click();

  await expect(page.getByRole('heading', { name: 'My Studio', exact: true })).toBeVisible();
  await expect(activeTab(page)).toHaveText(/My Studio/);
  await expect(dock(page).locator('.dock-count-badge')).toHaveText('1');

  await page.reload();
  await go(page, 'My Studio');
  await expect(dock(page).locator('.dock-count-badge')).toHaveText('1');
  await expect(page.getByRole('heading', { name: 'Nothing Saved Yet' })).toBeHidden();
});

// The page shown now, by the dock's highlighted tab.
const onPage = (page: Page, tab: string) => expect(activeTab(page)).toHaveText(new RegExp(tab));

test('Back closes the bell, then leaves the page; closing it from itself leaves no extra step', async ({ page }) => {
  await openHome(page);
  await go(page, 'Explore');
  await onPage(page, 'Explore');
  await go(page, 'Home');
  const bell = page.getByRole('dialog').filter({ has: page.getByRole('button', { name: 'Close notifications' }) });

  await header(page).getByRole('button', { name: 'Notifications' }).click();
  await expect(bell).toBeVisible();
  await page.goBack();
  await expect(bell).toBeHidden();
  await onPage(page, 'Home');

  // Closed with its own button: the next Back leaves Home for Explore.
  await header(page).getByRole('button', { name: 'Notifications' }).click();
  await bell.getByRole('button', { name: 'Close notifications' }).click();
  await expect(bell).toBeHidden();
  await page.goBack();
  await onPage(page, 'Explore');
});

test('Back closes AI captions opened from the bell, and stays on the page', async ({ page }) => {
  await openHome(page);
  await go(page, 'Explore');
  await go(page, 'Home');
  await header(page).getByRole('button', { name: 'Notifications' }).click();
  await page.getByRole('button', { name: /Try AI captions/ }).click();
  const ai = page.getByText('AI Captions', { exact: true });
  await expect(ai).toBeVisible();
  await page.goBack();
  await expect(ai).toBeHidden();
  await onPage(page, 'Home');
  await page.goBack();
  await onPage(page, 'Explore');
});

test('the sign-in sheet closed from itself leaves no extra Back step', async ({ page }) => {
  await openHome(page);
  await go(page, 'Explore');
  await go(page, 'Home');
  await header(page).getByRole('button', { name: 'Account' }).click();
  const sheet = page.getByRole('dialog').filter({ hasText: /sign in/i });
  await expect(sheet).toBeVisible();
  await escapeCloses(page, sheet);
  await page.goBack();
  await onPage(page, 'Explore');

  // Its Credits & licences takes its place; once that is closed, Back leaves Home.
  await go(page, 'Home');
  await header(page).getByRole('button', { name: 'Account' }).click();
  await sheet.getByRole('button', { name: 'Credits & licences' }).click();
  await expect(sheet).toBeHidden();
  const credits = page.getByRole('dialog', { name: 'Credits & licences' });
  await expect(credits).toBeVisible();
  await escapeCloses(page, credits);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goBack();
  await onPage(page, 'Explore');
});

test('what a sheet opens takes its Back step: Back returns to the page, then the one before', async ({ page }) => {
  await openHome(page);
  await go(page, 'Explore');
  await go(page, 'Home');

  // The bell's Open studio: the layout builder.
  await header(page).getByRole('button', { name: 'Notifications' }).click();
  await page.getByRole('button', { name: /Open studio/ }).click();
  await expect(page.locator('.persistent-builder-view.active-view')).toContainText('Canvas layout');
  await page.goBack();
  await onPage(page, 'Home');
  await page.goBack();
  await onPage(page, 'Explore');

  // The template preview's Edit: the editor.
  await go(page, 'Home');
  await openTrendingMeme(page);
  await page.goBack();
  await onPage(page, 'Home');
  await page.goBack();
  await onPage(page, 'Explore');
});

test('cold-loading #/gif opens GIF Studio directly and Pick a clip stays visible with one close button', async ({ page }) => {
  await page.goto('/#/gif');
  await expect(page.getByRole('heading', { name: 'GIF Studio' })).toBeVisible();
  const seeAll = page.getByRole('button', { name: 'See all' });
  if (await seeAll.isVisible().catch(() => false)) {
    await seeAll.click();
    const dialog = page.getByRole('dialog', { name: 'Pick a clip' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: /close/i })).toHaveCount(1);
  }
});
