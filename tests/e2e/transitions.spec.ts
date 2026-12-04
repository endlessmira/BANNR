import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

async function add(page: import('@playwright/test').Page, name: string) {
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name, exact: true }).click();
}

test('carousel: Transition is chosen in Properties; the next slide follows it', async ({ page }) => {
  await newProject(page);
  await add(page, 'Carousel');
  const tr = page.getByLabel('Transition', { exact: true });
  await expect(tr).toHaveValue('slide');
  await tr.selectOption('fade');
  await expect(page.locator('.canvas-render .bcc-i').nth(1)).toHaveCSS('opacity', '0');
  await page.getByLabel('Preset', { exact: true }).selectOption('double');
  await expect(page.getByLabel('Transition', { exact: true })).toHaveCount(0);
});

test('carousel set: every layer has its own transition, used on all slides', async ({ page }) => {
  await newProject(page);
  await add(page, 'Carousel Set');
  await expect(page.getByRole('combobox', { name: 'Between slides', exact: true })).toHaveCount(0);
  await page.getByLabel('Layer 1 · Transition', { exact: true }).selectOption('flip');
  await expect(page.locator('.canvas-render .bcs-l[data-fx="flip"]')).toHaveCount(1);
  await expect(page.locator('.canvas-render .bcs-l[data-fx="flip"] .bcs-c')).toHaveCount(3);
});
