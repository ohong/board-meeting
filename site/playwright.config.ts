import { defineConfig } from 'playwright/test';

const port = Number(process.env.BOARD_TEST_PORT ?? 8787);
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.pw.ts', // Keep browser tests out of the root bun test run.
  outputDir: './.vinext/test-results',
  workers: 1,
  use: { baseURL, channel: 'chromium', serviceWorkers: 'block' },
  webServer: {
    command: `bun run start --local --ip 127.0.0.1 --port ${port} --inspector-port 0`,
    url: `${baseURL}/api/live`,
  },
});
