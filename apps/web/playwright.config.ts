import { defineConfig, devices } from '@playwright/test';

/** The relay of packages/core/scripts/relay.mjs, whose address never changes. */
const RELAY = '/ip4/127.0.0.1/tcp/4197/ws/p2p/12D3KooWRawPbxPtP1eZaJpumGnyWX2DcUyd3RQnydr3eAto4Az7';
const PORT = 4196;

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results/output',
  timeout: 120_000,
  expect: { timeout: 10_000 },
  workers: 3,
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}/`, trace: 'retain-on-failure', actionTimeout: 15_000 },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: [
    { command: 'node ../../packages/core/scripts/relay.mjs 4197', port: 4197 },
    {
      // A build of its own, with the samples and the test relay, so that it can't be published by mistake.
      command: `yarn build && yarn preview --port ${PORT} --strictPort`,
      env: { VITE_SAMPLES: '1', VITE_RELAY_ADDR: RELAY, BUILD_DIR: 'test-results/site' },
      port: PORT,
      timeout: 180_000,
    },
  ],
});
