import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

test('carousel set layer: short labels, actions in the header, Image fit beside Type', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Carousel Set', exact: true }).click();

  const type = page.getByLabel('Slide 1 · Layer 1 · Type', { exact: true });
  await expect(type).toBeVisible();
  await expect(page.locator('label.sf', { has: type }).locator(':scope > span')).toHaveText('Type');
  await expect(type).toHaveCSS('height', '32px');

  const fit = page.getByLabel('Slide 1 · Layer 1 · Image fit', { exact: true });
  const t = (await type.boundingBox())!;
  const f = (await fit.boundingBox())!;
  expect(Math.abs(t.y - f.y)).toBeLessThan(6);
  expect(f.x).toBeGreaterThan(t.x);

  const card = page.locator('.grp-item').first();
  const head = (await card.locator(':scope > summary').boundingBox())!;
  const remove = (await card.getByRole('button', { name: 'Remove Slide 1 · Layer 1', exact: true }).boundingBox())!;
  const mid = (b: { y: number; height: number }) => b.y + b.height / 2;
  expect(Math.abs(mid(remove) - mid(head))).toBeLessThanOrEqual(2);
  const up = (await card.getByRole('button', { name: 'Move Slide 1 · Layer 1 up', exact: true }).boundingBox())!;
  expect(Math.abs(mid(up) - mid(head))).toBeLessThanOrEqual(2);

  await expect(card.locator('.img-ctl .slot-head b')).toHaveText('Image');
});
