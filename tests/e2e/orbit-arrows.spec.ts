import { expect, test, type Page } from '@playwright/test';
import { newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

async function orbitWithArrows(page: Page) {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Orbit Carousel', exact: true }).click();
  await page.getByLabel('Auto-rotate', { exact: true }).uncheck();
  await page.getByLabel('Arrows', { exact: true }).check();
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  return page.frameLocator('.preview-frame');
}
const transform = (page: Page) =>
  page.frameLocator('.preview-frame').locator('.bco-i').first().evaluate((e) => (e as HTMLElement).style.transform);

test('orbit carousel: a click on an arrow turns the ring and never opens the landing page', async ({ page }) => {
  const frame = await orbitWithArrows(page);
  await expect(frame.locator('.bco-next')).toBeVisible();
  const before = await transform(page);
  await frame.locator('.bco-next').click();
  await expect.poll(() => transform(page)).not.toBe(before);
  await expect(page.locator('.events-log')).toContainText('spin');
  await expect(page.locator('.toast')).toHaveCount(0);
});

test('orbit carousel: Enter on a focused arrow turns the ring', async ({ page }) => {
  const frame = await orbitWithArrows(page);
  await expect(frame.locator('.bco-prev')).toBeVisible();
  const before = await transform(page);
  await frame.locator('.bco-prev').focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => transform(page)).not.toBe(before);
  await expect(page.locator('.toast')).toHaveCount(0);
});
