import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'e2e', timeout: 60_000, retries: 0,
  use: { baseURL: 'http://127.0.0.1:5173', viewport: { width: 844, height: 390 }, channel: 'chrome',
    launchOptions: { args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] } },
  webServer: { command: 'npx vite --port 5173 --strictPort', url: 'http://127.0.0.1:5173', reuseExistingServer: true, timeout: 60_000 },
});
