// End-to-end tests in a real browser (npm run e2e): the dev server, a phone-sized page, and each
// test in a fresh browser profile (its own empty IndexedDB, so no one's drafts are touched). Locally
// it drives the installed Microsoft Edge; on CI, Playwright's own Chromium (installed by the e2e job).
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 180_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Pixel 7'],
        channel: process.env.CI ? undefined : 'msedge',
      },
    },
    ...(process.env.CI || process.env.E2E_WEBKIT
      ? [{
          name: 'webkit',
          testMatch: /app-shell\.spec\.ts|layouts\.spec\.ts/,
          use: { ...devices['iPhone 14'] },
        }]
      : []),
  ],
  webServer: {
    command: 'npm run dev -- --port 5173 --strictPort',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
