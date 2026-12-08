import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

test('50:50: handle icons and pulse; in hover mode the line follows the mouse without opening the landing page', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: '50:50', exact: true }).click();
  await page.getByRole('button', { name: 'Fit to banner', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Style', exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Before / After labels')).toHaveCount(0);

  const set = page.locator('.canvas-render .bwp');
  await page.getByRole('combobox', { name: 'Handle icon', exact: true }).selectOption('side-arrows');
  await expect(set).toHaveAttribute('data-hi', 'side-arrows');
  await expect(set.locator('.bwp-h svg')).toHaveCount(2);
  await expect(page.getByRole('combobox', { name: 'Handle shape', exact: true })).toHaveCount(0);
  await page.getByLabel('Pulsing handle', { exact: true }).check();
  await expect(set).toHaveAttribute('data-pulse', '');

  await page.getByRole('combobox', { name: 'Move the line by', exact: true }).selectOption('hover');
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const iframe = page.locator('.preview-frame');
  await expect(iframe).toBeVisible();
  const b = (await iframe.boundingBox())!;
  const y = b.y + b.height / 2;
  await page.mouse.move(b.x + b.width * 0.5, y);
  await page.mouse.move(b.x + b.width * 0.25, y, { steps: 6 });
  const frame = page.frameLocator('.preview-frame');
  await expect.poll(() => frame.locator('.bwp').evaluate((e) => parseFloat((e as HTMLElement).style.getPropertyValue('--p')))).toBeLessThan(35);
  await expect(page.locator('.toast')).toHaveCount(0);
});
