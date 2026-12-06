import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e',
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://127.0.0.1:4300',
    browserName: 'chromium',
    channel: process.env.CI ? undefined : 'msedge',
    headless: true,
    trace: 'retain-on-failure',
  },
  reporter: [['list'], ['json', {outputFile: 'test-results/results.json'}]],
  timeout: 45000,
  workers: 1,
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'pnpm dev --mode container',
        url: 'http://127.0.0.1:4300',
        reuseExistingServer: !process.env.CI,
      },
});
