import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

test('carousel: Preset replaces Style and still drives the layout', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Carousel', exact: true }).click();

  const preset = page.getByRole('combobox', { name: 'Preset', exact: true });
  await expect(page.getByRole('combobox', { name: 'Style', exact: true })).toHaveCount(0);
  await expect(preset).toHaveValue('classic');
  await expect(preset.locator('option', { hasText: 'None' })).toHaveCount(0);

  // Transition only exists for Classic and Blur: the hidden Style still controls it.
  const transition = page.getByRole('combobox', { name: 'Transition', exact: true });
  await expect(transition).toBeVisible();
  await preset.selectOption('deck');
  await expect(preset).toHaveValue('deck');
  await expect(transition).toHaveCount(0);
  await preset.selectOption('blur');
  await expect(transition).toBeVisible();
});
