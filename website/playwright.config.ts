import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
// Set BASE_URL to test a deployed site (for example the production URL) instead of the local build.
const REMOTE = process.env.BASE_URL;

// Runs against the production build in out/ (npm run build first).
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 4,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: REMOTE || `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  webServer: REMOTE ? undefined : { command: `npx serve out -l ${PORT} --no-clipboard`, url: `http://localhost:${PORT}`, reuseExistingServer: true, timeout: 60_000 },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'] } },
    { name: 'mobile-safari', use: { ...devices['iPhone 13'] } },
  ],
});
