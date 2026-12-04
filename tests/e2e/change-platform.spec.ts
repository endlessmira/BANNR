import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

test('the platform can be changed after creating a project; the click code follows', async ({ page }) => {
  await newProject(page); // an Adform project
  const badge = page.locator('.platform-badge');
  await expect(badge).toHaveText('Adform');

  await page.getByRole('combobox', { name: 'Ad platform', exact: true }).selectOption('cm360');
  await expect(badge).toHaveText('Campaign Manager 360');

  // The preview is built with the new platform's click code.
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const iframe = page.locator('.preview-frame');
  await expect(iframe).toBeVisible();
  const frame = (await (await iframe.elementHandle())!.contentFrame())!;
  await expect.poll(() => frame.evaluate(() => document.head.innerHTML)).toContain('name="ad.size"');
  expect(await frame.evaluate(() => document.documentElement.innerHTML)).not.toContain('Adform.DHTML.js');

  // On the home screen too.
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Platform for Untitled banner', exact: true }).selectOption('flashtalking');
  const card = page.locator('.client-sec .card', { hasText: 'Untitled banner' });
  await expect(card.locator('.chip-platform')).toHaveText('Flashtalking');
  await card.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page.locator('.platform-badge')).toHaveText('Flashtalking');
});
