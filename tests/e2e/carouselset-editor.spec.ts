import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

test("carousel set editor: slide tabs on top; each layer card holds this slide's image and the shared layer settings", async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Carousel Set', exact: true }).click();
  const ed = page.locator('[data-set-editor]');
  const tabs = ed.getByRole('tab');
  await expect(tabs).toHaveText(['Slide 1', 'Slide 2', 'Slide 3']);
  const tab = (await tabs.first().boundingBox())!;
  const first = ed.locator('.set-layer').first();
  expect((await first.boundingBox())!.y).toBeGreaterThan(tab.y);

  // One card: this slide's image together with the layer's settings.
  await expect(first.getByRole('button', { name: 'Leave Slide 1 · Layer 1 · Image empty', exact: true })).toBeVisible();
  await expect(first.getByLabel('Layer 1 · Transition', { exact: true })).toBeVisible();

  // Layer settings are shared: change on slide 2, the same on slide 1.
  await page.getByRole('tab', { name: 'Slide 2', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Leave Slide 2 · Layer 1 · Image empty', exact: true })).toBeVisible();
  await page.getByLabel('Layer 1 · Transition', { exact: true }).selectOption('flip');
  await page.getByRole('tab', { name: 'Slide 1', exact: true }).click();
  await expect(page.getByLabel('Layer 1 · Transition', { exact: true })).toHaveValue('flip');

  // A layer added on slide 1 is on slide 3 too.
  await page.getByRole('button', { name: '+ Add layer', exact: true }).click();
  await page.getByRole('tab', { name: 'Slide 3', exact: true }).click();
  await expect(ed.locator('.set-layer')).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Leave Slide 3 · Layer 2 · Image empty', exact: true })).toBeVisible();
});
