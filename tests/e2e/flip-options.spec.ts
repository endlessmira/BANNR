import { type Page, expect, test } from '@playwright/test';
import { newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

async function addFlip(page: Page): Promise<void> {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Flip', exact: true }).click();
  await expect(page.getByRole('slider', { name: 'Angle', exact: true })).toBeVisible();
}

test('flip: no Preset picker; Angle replaces Flips; Auto peek has its own settings', async ({ page }) => {
  await addFlip(page);
  await expect(page.getByRole('combobox', { name: 'Preset', exact: true })).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'Flips', exact: true })).toHaveCount(0);
  await expect(page.getByRole('slider', { name: 'Angle', exact: true })).toHaveValue('0');
  await expect(page.getByRole('combobox', { name: 'Flip on', exact: true })).toHaveValue('both');
  for (const n of ['Peek after', 'Peeks', 'Back shows for', 'Time between peeks']) {
    await expect(page.getByRole('spinbutton', { name: n, exact: true })).toBeVisible();
  }
  await page.getByLabel('Auto peek', { exact: true }).uncheck();
  await expect(page.getByRole('spinbutton', { name: 'Peeks', exact: true })).toHaveCount(0);
});

test('flip: Hover turns the card under the mouse; a click on the back opens the landing page', async ({ page }) => {
  await addFlip(page);
  await page.getByLabel('Auto peek', { exact: true }).uncheck();
  await page.getByRole('combobox', { name: 'Flip on', exact: true }).selectOption('hover');
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  await expect(page.frameLocator('.preview-frame').locator('.el-component')).toHaveCSS('touch-action', 'manipulation');
  const box = (await page.locator('.preview-frame').boundingBox())!;
  await page.mouse.move(box.x + 5, box.y + 5);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 5 });
  await expect(page.locator('.events-log')).toContainText('flip');
  await expect(page.locator('.toast')).toHaveCount(0);
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.locator('.toast')).toContainText('Test click');
});
