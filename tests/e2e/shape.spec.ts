import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

test('one Add shape button; Rectangle or Ellipse is chosen in Properties', async ({ page }) => {
  await newProject(page);
  await expect(page.getByTitle('Add rectangle', { exact: true })).toHaveCount(0);
  await expect(page.getByTitle('Add ellipse', { exact: true })).toHaveCount(0);

  await page.getByTitle('Add shape', { exact: true }).click();
  await expect(page.locator('.hitbox[data-name="Rectangle"]')).toHaveCount(1);
  const shape = page.getByLabel('Shape', { exact: true });
  await expect(shape).toHaveValue('rect');

  await shape.selectOption('ellipse');
  await expect(page.locator('.hitbox[data-name="Ellipse"]')).toHaveCount(1);
  await expect(page.locator('.hitbox[data-name="Rectangle"]')).toHaveCount(0);

  await shape.selectOption('rect');
  await expect(page.locator('.hitbox[data-name="Rectangle"]')).toHaveCount(1);
});
