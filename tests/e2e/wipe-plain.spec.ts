import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

test('50:50: no Preset dropdown; handle icon None shows just the line, with no handle settings', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: '50:50', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Preset', exact: true })).toHaveCount(0);
  const set = page.locator('.canvas-render .bwp');
  await expect(set.locator('.bwp-h')).toHaveCount(1);

  await page.getByRole('combobox', { name: 'Handle icon', exact: true }).selectOption('dot');
  await expect(set.locator('.bwp-h')).toHaveCount(0);
  await expect(set.locator('.bwp-line')).toHaveCount(1);
  for (const name of ['Handle shape', 'Handle size', 'Handle colour', 'Handle icon colour']) {
    await expect(page.getByLabel(name, { exact: true })).toHaveCount(0);
  }
  await expect(page.getByLabel('Pulsing handle', { exact: true })).toHaveCount(0);

  await page.getByRole('combobox', { name: 'Handle icon', exact: true }).selectOption('arrows');
  await expect(set.locator('.bwp-h')).toHaveCount(1);
  await expect(page.getByRole('spinbutton', { name: 'Handle size', exact: true })).toBeVisible();
});
