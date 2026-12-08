import { expect, test } from '@playwright/test';
import { addAt, newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

test('text layers: Text outline is on the letters; there is no box stroke', async ({ page }) => {
  await newProject(page);
  await addAt(page, 'Add text', 20, 20);
  await expect(page.locator('[data-title="Box stroke"], [data-title="Stroke"]')).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'Text outline', exact: true }).check();
  const card = page.locator('[data-ps-switch="text-outline"]');
  await card.getByRole('spinbutton', { name: 'Text outline width', exact: true }).fill('4');
  const copy = page.locator('.canvas-render .bnr-ts');
  await expect(copy).toHaveCount(1);
  await expect(copy).toHaveCSS('-webkit-text-stroke-width', '8px');
  // The real letters stay on top, in their own colour.
  await expect(page.locator('.canvas-render .el-text > span:not(.bnr-ts)').first()).toBeVisible();

  await addAt(page, 'Add shape', 40, 40);
  await expect(page.locator('[data-title="Stroke"]')).toHaveCount(1);
});
