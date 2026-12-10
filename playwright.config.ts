import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { defineConfig, devices } from '@playwright/test';
import { PORTS } from './e2e/ports';
const APP = `http://localhost:${PORTS.app}`;

// shortcut: reuse the headless shell already on this machine; elsewhere run `npx playwright install chromium`.
const shell = `${homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-mac-arm64/chrome-headless-shell`;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: { baseURL: APP, trace: 'retain-on-failure', ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 },
    launchOptions: existsSync(shell) ? { executablePath: shell } : {} },
  // Never reuse a server: one on this port could be talking to other emulators.
  webServer: {
    command: `npm run dev -w app -- --port ${PORTS.app} --strictPort --bypass-lock`, url: APP, reuseExistingServer: false, timeout: 60_000,
    env: { VITE_EMU_AUTH: String(PORTS.auth), VITE_EMU_FIRESTORE: String(PORTS.firestore), VITE_EMU_STORAGE: String(PORTS.storage), VITE_EMU_FUNCTIONS: String(PORTS.functions) },
  },
});
