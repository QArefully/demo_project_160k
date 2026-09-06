import { defineConfig } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const e2eDirectory = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(e2eDirectory, '../..');
const externalBaseUrl = process.env.E2E_BASE_URL;
const testDatabasePath = path.join(e2eDirectory, '.data', 'shop.db');

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  timeout: 45_000,
  expect: { timeout: 7_500 },
  use: {
    baseURL: externalBaseUrl ?? 'http://127.0.0.1:5173',
    browserName: 'chromium',
    headless: false,
    viewport: { width: 1920, height: 1080 },
    locale: 'en-GB',
    timezoneId: 'Europe/London',
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  webServer: externalBaseUrl
    ? undefined
    : {
        command: 'npm run dev',
        cwd: repositoryRoot,
        env: { ...process.env, SHOP_DB_PATH: testDatabasePath },
        url: 'http://127.0.0.1:3001/health',
        reuseExistingServer: false,
        timeout: 120_000,
      },
});
