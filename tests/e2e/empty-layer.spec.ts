import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

test('Depth Card: Empty layer adds a transparent PNG the size of the component', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Depth Card', exact: true }).click();
  const warn = page.locator('.anim-warn', { hasText: 'Fill the required slots' });
  await expect(warn).toHaveCount(1);

  await page.getByRole('button', { name: 'Empty layer for Layers (background first)', exact: true }).click();
  await expect(page.locator('.asset-row').first()).toContainText('empty-480x480');
  await expect(warn).toHaveCount(0);
});
