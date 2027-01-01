import { defineConfig, devices } from '@playwright/test';
import { BROWSER_HOME } from './tests/u1-first-order/browser/support/browser-home.ts';

/**
 * The whole app in three browser engines: Chromium (Chrome and Edge), WebKit (Safari) and Firefox.
 * Each worker has an app, an encrypted connection and a database of its own.
 */
export default defineConfig({
  testDir: './tests/u1-first-order/browser',
  globalSetup: './tests/u1-first-order/browser/support/prepare.ts',
  outputDir: './test-results',
  reporter: 'list',
  // One for each engine. More would make a small computer slow, and slow is not the same as broken.
  workers: 3,
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: {
    // The certificate is made for this run only.
    ignoreHTTPSErrors: true,
    locale: 'en-IN',
    trace: 'off',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    {
      name: 'firefox',
      use: {
        ...devices['Desktop Firefox'],
        // Firefox writes into the home folder of the person who starts it. Here it gets one of its own.
        launchOptions: {
          env: { ...process.env, HOME: BROWSER_HOME, CFFIXED_USER_HOME: BROWSER_HOME },
        },
      },
    },
  ],
});
