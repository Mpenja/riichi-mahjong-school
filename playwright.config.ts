import { defineConfig } from '@playwright/test';
// Runs against the production build (vite preview) so the offline service worker is real.
// Uses the installed Google Chrome: Playwright's own browser downloads are blocked in this workspace.
export default defineConfig({
  testDir: 'e2e', timeout: 90_000, retries: 0, workers: 1,
  use: { baseURL: 'http://127.0.0.1:4173', viewport: { width: 844, height: 390 }, channel: 'chrome',
    launchOptions: { args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] } },
  webServer: { command: 'npm run build && npx vite preview --port 4173 --strictPort', url: 'http://127.0.0.1:4173', reuseExistingServer: false, timeout: 120_000 },
});
