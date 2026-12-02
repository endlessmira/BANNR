import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

test('rounded corners: CTA in the Corners section; components for the layer and their images', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add CTA button', { exact: true }).click();
  await page.getByRole('spinbutton', { name: 'Corner radius', exact: true }).fill('12');
  await expect(page.locator('.canvas-render .el-button')).toHaveCSS('border-top-left-radius', '12px');

  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Counter', exact: true }).click();
  await page.getByRole('spinbutton', { name: 'Component corner radius', exact: true }).fill('20');
  await expect(page.locator('.canvas-render .el-component')).toHaveCSS('border-top-left-radius', '20px');
  await expect(page.getByRole('spinbutton', { name: 'Image corner radius', exact: true })).toHaveValue('0');
});
