const { defineConfig } = require('@playwright/test');
const os = require('node:os');
const path = require('node:path');

module.exports = defineConfig({
  outputDir: path.join(os.tmpdir(), 'quizjagten-playwright-results'),
  testDir: '.',
  testMatch: 'live.spec.js',
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:8000',
    browserName: 'chromium',
    headless: true,
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'python -m http.server 8000 --bind 127.0.0.1 --directory ..',
    url: 'http://127.0.0.1:8000/',
    reuseExistingServer: !process.env.CI,
    stdout: 'ignore',
    timeout: 30_000,
  },
});
