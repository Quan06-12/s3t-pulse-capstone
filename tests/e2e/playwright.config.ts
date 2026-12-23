import { defineConfig, devices } from '@playwright/test';

// M4 end-to-end suite. It builds the real web app (vite build) and serves it with `vite preview`;
// the API is mocked per test with page.route (support/mockApi.ts), so the suite needs no database,
// Firebase or Pusher and gives the same result on every machine and in CI.
const PORT = 4174;
export const MOCK_API = 'http://127.0.0.1:5998';

export default defineConfig({
  testDir: './specs',
  fullyParallel: true,
  forbidOnly: Boolean(process.env['CI']),
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
    // Optional: an already-installed Chromium (e.g. a sandbox that cannot download Playwright's own).
    ...(process.env['PW_CHROMIUM_PATH'] ? { launchOptions: { executablePath: process.env['PW_CHROMIUM_PATH'] } } : {}),
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    // Empty VITE_* values: no Firebase, no Pusher, no Sentry in the test build.
    command: `npm run build -w @s3t-pulse/web && npm run preview -w @s3t-pulse/web -- --host 127.0.0.1 --port ${PORT} --strictPort`,
    cwd: '../..',
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env['CI'],
    timeout: 120_000,
    env: {
      VITE_API_BASE_URL: MOCK_API,
      VITE_FIREBASE_API_KEY: '',
      VITE_FIREBASE_AUTH_DOMAIN: '',
      VITE_FIREBASE_PROJECT_ID: '',
      VITE_FIREBASE_APP_ID: '',
      VITE_PUSHER_KEY: '',
      VITE_SENTRY_DSN: '',
    },
  },
});
