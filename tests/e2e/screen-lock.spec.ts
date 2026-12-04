import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

const pageScroll = (page: import('@playwright/test').Page) => page.evaluate(() => {
  window.scrollTo(0, 99999);
  const y = window.scrollY;
  window.scrollTo(0, 0);
  return y;
});

test('the editor never scrolls as a page; the home screen still does', async ({ page }) => {
  await newProject(page);
  // A long Properties panel with Slots (the case that used to grow the page).
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Cube', exact: true }).click();
  await expect(page.locator('.slot').first()).toBeVisible();
  await page.mouse.move(800, 300);
  await page.mouse.wheel(0, 2000);
  expect(await pageScroll(page)).toBe(0);
  expect(await page.evaluate(() => getComputedStyle(document.body).overflowY)).toBe('hidden');

  await page.goto('/');
  expect(await page.evaluate(() => getComputedStyle(document.body).overflowY)).not.toBe('hidden');
});
