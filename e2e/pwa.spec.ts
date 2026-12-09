import { test, expect } from '@playwright/test';
import { spawn, execSync, type ChildProcess } from 'node:child_process';
import { seed } from '../scripts/seed';
import { signIn, ready } from './ui';

let preview: ChildProcess | undefined;
test.beforeAll(async () => {
  await seed();
  execSync('npm run build -w app', { stdio: 'ignore' });
  preview = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { cwd: 'app', stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    if (await fetch('http://localhost:4173/').then(r => r.ok, () => false)) return;
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error('vite preview did not start');
});
test.afterAll(() => { preview?.kill(); });
test.setTimeout(180_000);

test('the production build is installable and registers a service worker', async ({ page }) => {
  await page.goto('http://localhost:4173/');
  await expect(page.locator('link[rel=manifest]')).toHaveCount(1);
  const manifest = await (await fetch('http://localhost:4173' + (await page.locator('link[rel=manifest]').getAttribute('href')))).json();
  expect(manifest).toMatchObject({ name: 'Keyring', theme_color: '#0e6b68', background_color: '#f6f5f2', display: 'standalone' });
  expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);
  expect(await page.evaluate(async () => !!(await navigator.serviceWorker.ready).active)).toBe(true);
});

test('every screen fits a 390px phone in dark mode', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
  await signIn(page, 'owner@example.com');
  await ready(page);
  const wide: string[] = [];
  for (const path of ['/', '/properties', '/properties/LIS-01', '/properties/ALG-03', '/worth', '/calendar', '/money', '/documents', '/access', '/settings']) {
    await page.goto(path);
    await ready(page);
    await page.waitForTimeout(300);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    if (w !== 390) wide.push(`${path} ${w}px`);
  }
  expect(wide).toEqual([]);
});
