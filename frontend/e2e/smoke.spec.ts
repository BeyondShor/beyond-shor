/**
 * Smoke tests — verify that all major pages load without errors.
 * These run fast and catch routing / rendering regressions.
 */

import { test, expect } from '@playwright/test';

test.describe('Smoke — German locale (default)', () => {
  test('homepage loads', async ({ page }) => {
    await page.goto('/de');
    // Title is "Beyond Shor — …" (space-separated, not hyphenated)
    await expect(page).toHaveTitle(/beyond shor/i);
  });

  test('playground page loads and shows mode toggles', async ({ page }) => {
    await page.goto('/de/playground');
    await expect(page.getByRole('button', { name: 'Verschlüsselung', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Signaturen', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Generieren', exact: true })).toBeVisible();
  });

  test('CBOM page loads and shows the inventory heading', async ({ page }) => {
    await page.goto('/de/cbom');
    await expect(page.locator('h1').first()).toHaveText('Kryptografisches Inventar');
  });

  test('about page loads', async ({ page }) => {
    await page.goto('/de/about');
    await expect(page).toHaveTitle(/.+/);
  });

  test('impressum page loads', async ({ page }) => {
    await page.goto('/de/impressum');
    await expect(page).toHaveTitle(/.+/);
  });
});

test.describe('Smoke — English locale', () => {
  test('homepage loads', async ({ page }) => {
    await page.goto('/en');
    await expect(page).toHaveTitle(/beyond shor/i);
  });

  test('playground page loads in English', async ({ page }) => {
    await page.goto('/en/playground');
    await expect(page.getByRole('button', { name: 'Encryption', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Signatures', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();
  });

  test('CBOM page loads in English', async ({ page }) => {
    await page.goto('/en/cbom');
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('h1').first()).toHaveText('Cryptographic Inventory');
  });
});

test.describe('i18n — language switch', () => {
  test('German playground URL serves German UI', async ({ page }) => {
    await page.goto('/de/playground');
    await expect(page.getByRole('button', { name: 'Verschlüsselung', exact: true })).toBeVisible();
  });

  test('English playground URL serves English UI', async ({ page }) => {
    await page.goto('/en/playground');
    await expect(page.getByRole('button', { name: 'Encryption', exact: true })).toBeVisible();
  });
});

test('theme switch changes the page and is remembered', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/en');
  await page.getByRole('button', { name: 'Dark', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Light', exact: true })).toBeVisible();
});

test('timeline page loads in both languages', async ({ page }) => {
  expect((await page.goto('/de/timeline'))?.status()).toBe(200);
  expect((await page.goto('/en/timeline'))?.status()).toBe(200);
});
