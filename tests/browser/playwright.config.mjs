import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
const artifact = name => fileURLToPath(new URL(`./artifacts/${name}`, import.meta.url));

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.mjs',
  outputDir: './artifacts/results',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [
    ['list'],
    ['json', { outputFile: artifact('results.json') }],
    ['html', { outputFolder: artifact('html'), open: 'never' }],
    ['./evidence-reporter.mjs'],
  ],
  use: {
    baseURL: process.env.ACCEPTANCE_BASE_URL || 'https://localhost:18443',
    ignoreHTTPSErrors: true,
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    browserName: 'chromium',
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
      : {},
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
});
