import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

test('header: the platform dropdown fits on one line, as tall as the header controls', async ({ page }) => {
  await newProject(page);
  const pick = page.getByRole('combobox', { name: 'Ad platform', exact: true });
  await pick.selectOption('cm360');
  await expect(page.locator('.platform-badge')).toHaveText('Campaign Manager 360');
  const box = (await page.locator('.platform-pick').boundingBox())!;
  const edit = (await page.getByRole('button', { name: 'Edit', exact: true }).boundingBox())!;
  expect(box.height).toBeLessThanOrEqual(34);
  expect(box.height).toBeLessThanOrEqual(edit.height + 4);
  const top = Math.round(box.y + box.height / 2);
  expect(Math.abs(top - Math.round(edit.y + edit.height / 2))).toBeLessThanOrEqual(3);
});
