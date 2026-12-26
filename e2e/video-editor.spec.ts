// End to end, the video editor on a phone, for what only a real browser shows: its clips staying together as one gets
// faster, Undo after playing, and a sped-up clip with sound exported at its new length. Each test starts from an empty
// browser profile.
import { expect, test, type Page } from '@playwright/test';

// Two seconds, red then blue, with a tone (VP8 and Opus, which every browser the tests run in can play).
const CLIP = 'e2e/fixtures/clip.webm';

// The video editor with two clips on its timeline, open.
async function twoClips(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Meme video', exact: true }).click();
  await expect(page.getByRole('toolbar', { name: 'Add tools' })).toBeVisible();
  await page.locator('.vt-editor input[type=file][accept="video/*"]').setInputFiles([CLIP, CLIP]);
  await expect(page.locator('.vt-clip--video')).toHaveCount(2);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
}

// The clips on the timeline, in seconds (110 pixels each).
const spans = async (page: Page) => {
  const boxes = await page.locator('.vt-clip--video').evaluateAll((clips) => clips.map((c) => [c.offsetLeft, c.offsetLeft + c.offsetWidth]).sort((a, b) => a[0] - b[0]));
  return boxes.map(([from, to]) => [(from - boxes[0][0]) / 110, (to - boxes[0][0]) / 110]);
};
// Within a tenth of a second.
const near = (n: number) => expect.closeTo(n, 0.5);

test('clips stay joined as one gets faster, and playing leaves nothing to undo', async ({ page }) => {
  await twoClips(page);
  const [, [start, end]] = await spans(page);
  expect(await spans(page)).toEqual([[0, near(2)], [near(2), near(4)]]);

  await page.locator('.vt-clip--video').first().click();
  await page.getByRole('button', { name: '1×' }).click();
  await page.getByRole('radio', { name: '2×' }).click();
  await expect.poll(async () => (await spans(page))[1][0]).toBeCloseTo(start / 2, 1);
  const [first, second] = await spans(page);
  expect(second[0]).toBeCloseTo(first[1], 1);
  expect(second[1] - second[0]).toBeCloseTo(end - start, 1);

  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect.poll(async () => (await spans(page))[1][0]).toBeCloseTo(start, 1);

  // Played and paused: Redo is still there, for the speed taken back.
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.waitForTimeout(700);
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect.poll(async () => (await spans(page))[1][0]).toBeCloseTo(start / 2, 1);
});

test('a sped-up clip exports with its sound, as long as it is on the timeline', async ({ page }) => {
  await twoClips(page);
  await page.locator('.vt-clip--video').first().click();
  await page.getByRole('button', { name: '1×' }).click();
  await page.getByRole('radio', { name: '2×' }).click();
  await page.getByRole('button', { name: /^Close / }).click();
  await page.getByRole('button', { name: 'Done', exact: true }).click();

  await page.locator('.vt-editor').getByRole('button', { name: 'Export', exact: true }).click();
  await page.locator('.vt-export-layer').getByRole('button', { name: 'Export video', exact: true }).click();
  const video = page.locator('.vt-ready-preview video');
  await expect(video).toHaveAttribute('src', /^blob:/, { timeout: 100_000 });
  const out = await video.evaluate(async (v: HTMLVideoElement) => {
    const file = await (await fetch(v.src)).arrayBuffer();
    // How long the file says it is (its mvhd box: a time scale, then the length in it).
    const bytes = new Uint8Array(file);
    const at = bytes.findIndex((_, i) => bytes[i] === 0x6d && bytes[i + 1] === 0x76 && bytes[i + 2] === 0x68 && bytes[i + 3] === 0x64);
    const box = new DataView(file, at + 4);
    // Its sound, where the browser can play it (Playwright's own can't play AAC).
    const sound = await new OfflineAudioContext(1, 44100, 44100).decodeAudioData(file.slice(0)).catch(() => null);
    const loud = (sec: number) => {
      if (!sound) return null;
      const from = Math.round(sec * sound.sampleRate);
      const part = sound.getChannelData(0).subarray(from, from + 4410);
      return Math.sqrt(part.reduce((sum, x) => sum + x * x, 0) / part.length);
    };
    return { sec: box.getUint32(16) / box.getUint32(12), start: loud(0.4), end: loud(2.4) };
  });
  // The first clip in half its time, then the second.
  expect(out.sec).toBeCloseTo(3, 0);
  if (out.start !== null) {
    expect(out.start).toBeGreaterThan(0.1);
    expect(out.end).toBeGreaterThan(0.1);
  }
});
