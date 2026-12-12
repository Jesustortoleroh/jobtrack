import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './client/tests/e2e',
  use: {
    baseURL: 'http://localhost:5173',
    browserName: 'chromium',
    trace: 'on-first-retry',
  },
  webServer: [
    {
      command: 'node client/tests/e2e/mock-resend-server.mjs',
      url: 'http://127.0.0.1:4318/health',
      reuseExistingServer: !process.env.CI,
      timeout: 10_000,
    },
    {
      command: 'pnpm --dir server dev',
      url: 'http://localhost:3000/health',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        PORT: '3000',
        NODE_ENV: 'test',
        CLIENT_URL: 'http://localhost:5173',
        BETTER_AUTH_URL: 'http://localhost:3000',
        RESEND_API_KEY: 'playwright-test-key',
        RESEND_FROM_EMAIL: 'JobTrack <verify@example.com>',
        RESEND_API_BASE_URL: 'http://127.0.0.1:4318',
      },
    },
    {
      command: 'pnpm --dir client dev',
      url: 'http://localhost:5173',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
