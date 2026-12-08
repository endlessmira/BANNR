import { type Page, expect, test } from '@playwright/test';
import { newProject } from './helpers';

async function addDepthCard(page: Page): Promise<void> {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Depth Card', exact: true }).click();
}

test('depth card: Layer bleed is Auto; Custom shows the amount; Pop out lets layers past the card', async ({ page }) => {
  await addDepthCard(page);
  const mode = page.getByRole('combobox', { name: 'Layer bleed', exact: true });
  await expect(mode).toHaveValue('auto');
  // A slider setting: the slider is named after the setting, its number box adds "value".
  await expect(page.getByRole('slider', { name: 'Bleed amount', exact: true })).toHaveCount(0);
  await mode.selectOption('custom');
  await expect(page.getByRole('slider', { name: 'Bleed amount', exact: true })).toBeVisible();
  await expect(page.getByRole('spinbutton', { name: 'Bleed amount value', exact: true })).toHaveValue('5');

  await page.getByRole('checkbox', { name: 'Pop out of the card', exact: true }).check();
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const comp = page.frameLocator('.preview-frame').locator('.el-component');
  await expect(comp).toHaveCSS('touch-action', 'pan-y');
  await expect(comp).toHaveCSS('overflow', 'visible');
  await expect(comp.locator('.bct')).toHaveCSS('overflow', 'visible');
});
