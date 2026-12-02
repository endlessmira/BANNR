import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

test('number boxes stay wide enough for their value, even next to long labels', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Counter', exact: true }).click();
  for (const name of ['Component corner radius', 'Image corner radius']) {
    const box = await page.getByRole('spinbutton', { name, exact: true }).boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(64);
  }
});
