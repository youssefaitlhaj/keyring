import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { defineConfig, devices } from '@playwright/test';

// shortcut: reuse the headless shell already on this machine; elsewhere run `npx playwright install chromium`.
const shell = `${homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-mac-arm64/chrome-headless-shell`;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: { baseURL: 'http://localhost:5173', trace: 'retain-on-failure', ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 },
    launchOptions: existsSync(shell) ? { executablePath: shell } : {} },
  webServer: { command: 'npm run dev -w app -- --strictPort', url: 'http://localhost:5173', reuseExistingServer: true, timeout: 60_000 },
});
