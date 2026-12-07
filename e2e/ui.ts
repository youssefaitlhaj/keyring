import { expect, type Page } from '@playwright/test';
import { PASSWORD } from './admin';

export async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto('/');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}
export async function signUp(page: Page, name: string, email: string) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Create one' }).click();
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
}
/** Names offered by the portfolio filter in the page header. */
export async function scopeOptions(page: Page) {
  await page.locator('.pfdd .dd-btn').click();
  const names = await page.locator('.pfdd .pop .opt .ol').allTextContents();
  await page.keyboard.press('Escape');
  return names;
}
export const ready = (page: Page) => expect(page.locator('#main h1').first()).toBeVisible({ timeout: 30000 });
