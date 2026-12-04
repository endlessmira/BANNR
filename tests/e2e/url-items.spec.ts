import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

test('banner settings: the click-through URL is checked and shared with the Export dialog', async ({ page }) => {
  await newProject(page);
  await expect(page.locator('.props-title')).toHaveText('Banner 480×480');
  const url = page.getByRole('textbox', { name: 'Click-through URL', exact: true });
  const section = page.locator('[data-title="Click-through"]');
  await url.fill('example');
  await url.blur();
  await expect(section.getByRole('alert')).toHaveText('× Enter a full URL, e.g. https://example.com.');
  await expect(url).toHaveAttribute('aria-invalid', 'true');

  await url.fill('https://shop.example.com/');
  await url.blur();
  await expect(section.getByRole('alert')).toHaveCount(0);
  await expect(section).toContainText('✓ Valid.');

  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await expect(page.getByLabel('Landing URL', { exact: true })).toHaveValue('https://shop.example.com/');
});

test('repeatable items: tabs, Remove last and separated, fields grouped by meaning', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Carousel Set', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Slide 1', exact: true })).toHaveAttribute('aria-selected', 'true');

  const dup = (await page.getByRole('button', { name: 'Duplicate Slide 1', exact: true }).boundingBox())!;
  const rem = (await page.getByRole('button', { name: 'Remove Slide 1', exact: true }).boundingBox())!;
  expect(rem.x).toBeGreaterThan(dup.x + dup.width);

  const delay = page.getByRole('spinbutton', { name: 'Slide 1 · Layer 1 · Delay', exact: true });
  const timing = page.locator('[data-cs-row="timing"]', { has: delay });
  await expect(timing).toHaveCount(1);
  await expect(timing.getByLabel('Slide 1 · Layer 1 · Transition', { exact: true })).toBeVisible();
  await expect(timing.getByRole('spinbutton', { name: 'Slide 1 · Layer 1 · Length', exact: true })).toBeVisible();
});
