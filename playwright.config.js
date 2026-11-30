const { defineConfig } = require('@playwright/test');
const fs = require('node:fs');
const port = process.env.FISHING_TEST_PORT || '4173';
const baseURL = 'http://127.0.0.1:' + port;

const systemChromium = process.env.CHROMIUM_PATH ||
  (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);

module.exports = defineConfig({
  testDir: './tests',
  testMatch: 'game.spec.js',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL,
    viewport: { width: 1280, height: 720 },
    launchOptions: {
      executablePath: systemChromium,
      args: ['--no-sandbox']
    }
  },
  webServer: {
    command: 'python3 -m http.server ' + Number(port) + ' --bind 127.0.0.1',
    url: baseURL + '/',
    reuseExistingServer: true,
    timeout: 15_000
  }
});
