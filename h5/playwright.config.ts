import { defineConfig, devices } from '@playwright/test'
export default defineConfig({
  testDir: './tests', fullyParallel: false, workers: 1,
  use: { baseURL: process.env.H5_TEST_URL || 'http://127.0.0.1:4175/h5/', ...devices['iPhone 13'], defaultBrowserType: 'chromium', headless: true, launchOptions: process.env.H5_CHROMIUM ? { executablePath: process.env.H5_CHROMIUM } : undefined, trace: 'retain-on-failure' },
  webServer: process.env.H5_TEST_URL ? undefined : [
    { command: 'python3 tests/backend.py', url: 'http://127.0.0.1:18791/api/health', reuseExistingServer: false },
    { command: 'H5_API_TARGET=http://127.0.0.1:18791 H5_API_KEEP_PREFIX=1 npm run dev -- --port 4175 --strictPort', url: 'http://127.0.0.1:4175/h5/', reuseExistingServer: false },
  ],
})
