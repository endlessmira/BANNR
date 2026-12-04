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

test('carousel set: transitions between slides and for every layer', async ({ page }) => {
  await newProject(page);
  await add(page, 'Carousel Set');
  await page.getByLabel('Between slides', { exact: true }).selectOption('windmill');
  await expect(page.locator('.canvas-render .bcs')).toHaveAttribute('data-tr', 'windmill');
  await page.getByLabel('Slide 1 · Layer 1 · Transition', { exact: true }).selectOption('flip');
  await expect(page.locator('.canvas-render [data-s="0"] [data-fx="flip"]')).toHaveCount(1);
});
