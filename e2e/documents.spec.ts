import { test, expect, type Page } from '@playwright/test';
import { seed } from '../scripts/seed';
import { signIn, ready } from './ui';
import { db, bucket } from './admin';

test.describe.configure({ mode: 'serial' });
test.beforeAll(async () => { await seed(); });

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGNk+M/AwMDAxMDAwMDAAAANHQEDK+mmyAAAAABJRU5ErkJggg==', 'base64');
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');

async function openUpload(page: Page) {
  await page.goto('/documents');
  await page.getByRole('button', { name: 'Upload' }).click();
  return page.locator('#dlg');
}
const pick = async (page: Page, label: string, option: string) => {
  await page.getByRole('button', { name: label, exact: true }).click();
  await page.locator('.pop:popover-open .opt', { hasText: option }).first().click();
};
const row = (page: Page, name: string) => page.locator('#main tbody tr', { hasText: name });

test('uploads, previews, downloads and renames', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  const dlg = await openUpload(page);
  await pick(page, 'Property', 'LIS-01');
  await dlg.locator('[name=files]').setInputFiles([{ name: 'boiler-invoice.pdf', mimeType: 'application/pdf', buffer: PDF }, { name: 'boiler-photo.png', mimeType: 'image/png', buffer: PNG }]);
  await dlg.getByRole('button', { name: 'Upload 2 files' }).click();
  await expect(page.locator('#toast')).toHaveText('2 files uploaded to LIS-01');

  await row(page, 'boiler-invoice.pdf').locator('td').nth(1).click();
  const viewer = page.locator('#viewer');
  await expect(viewer.locator('.stage canvas')).toHaveCount(1);
  const [dl] = await Promise.all([page.waitForEvent('download'), viewer.getByRole('button', { name: 'Download' }).click()]);
  expect(dl.suggestedFilename()).toBe('boiler-invoice.pdf');
  await viewer.locator('.vform [name=name]').fill('Boiler invoice, December.pdf');
  await viewer.getByRole('button', { name: 'Save details' }).click();
  await expect(viewer.locator('#vtitle')).toHaveText('Boiler invoice, December.pdf');
  await page.keyboard.press('ArrowRight');
  await expect(viewer.locator('#vtitle')).not.toHaveText('Boiler invoice, December.pdf');
  await page.keyboard.press('Escape');

  await row(page, 'boiler-photo.png').locator('td').nth(1).click();
  await expect(viewer.locator('.stage img')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
});

test('bulk deletes two documents', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/documents');
  const rows = page.locator('#main tbody tr');
  await expect(row(page, 'boiler-photo.png')).toBeVisible();
  const before = await rows.count();
  await row(page, 'Boiler invoice, December.pdf').getByRole('checkbox').check();
  await row(page, 'boiler-photo.png').getByRole('checkbox').check();
  await expect(page.locator('.bulk b')).toHaveText('2 selected');
  await page.locator('.bulk').getByRole('button', { name: /Delete/ }).click();
  await page.locator('#dlg').getByRole('button', { name: 'Delete' }).click();
  await expect(page.locator('#toast')).toHaveText('2 documents deleted');
  await expect(rows).toHaveCount(before - 2);
});

test('refuses files over 25 MB and programs', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  const dlg = await openUpload(page);
  await dlg.locator('[name=files]').setInputFiles({ name: 'scan.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(26 * 1024 * 1024) });
  await dlg.getByRole('button', { name: /^Upload/ }).click();
  await expect(dlg.locator('.err')).toHaveText('One file is over 25 MB');
  await dlg.locator('[name=files]').setInputFiles({ name: 'setup.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('MZ') });
  await dlg.getByRole('button', { name: /^Upload/ }).click();
  await expect(dlg.locator('.err')).toHaveText('Use PDF, photos (JPG, PNG, WebP, HEIC), Word or Excel files');
});

test('a file whose record claims an active type is never previewed or opened on the app origin', async ({ page }) => {
  // Written with admin rights: the rules refuse SVG uploads, so this stands for a record edited around them.
  await bucket().file('docs/lis/LIS-01/svg-1').save('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>', { contentType: 'image/svg+xml' });
  await db.doc('documents/svg-1').set({ pf: 'lis', propId: 'LIS-01', name: 'drawing.svg', cat: 'Other', date: '2026-12-01', expires: null, size: 60, contentType: 'image/svg+xml', path: 'docs/lis/LIS-01/svg-1', lastBy: 'seed' });
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/documents');
  await row(page, 'drawing.svg').locator('td').nth(1).click();
  const viewer = page.locator('#viewer');
  await expect(viewer.locator('.nopv')).toBeVisible();
  await expect(viewer.locator('.stage img')).toHaveCount(0);
  await expect(viewer.getByRole('button', { name: 'Open in a new tab' })).toHaveCount(0);
});
