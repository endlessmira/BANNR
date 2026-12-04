import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

const add = async (page: import('@playwright/test').Page, name: string) => {
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name, exact: true }).click();
};

test('gesture: the motion picker is called Preset; the old preset list stays hidden', async ({ page }) => {
  await newProject(page);
  await add(page, 'Gesture');
  const preset = page.getByLabel('Preset', { exact: true });
  await expect(preset).toHaveCount(1);
  await expect(preset.locator('option')).toContainText(['Tap', 'Swipe left and right', 'Drag (from A to B)']);
  await expect(page.getByRole('combobox', { name: 'Gesture', exact: true })).toHaveCount(0);

  // Settings that depend on it still follow it.
  await expect(page.getByRole('spinbutton', { name: 'Drag to X', exact: true })).toHaveCount(0);
  await preset.selectOption('drag');
  await expect(page.getByRole('spinbutton', { name: 'Drag to X', exact: true })).toBeVisible();

  await add(page, 'Carousel');
  await expect(page.getByLabel('Preset', { exact: true })).toBeVisible();
});
