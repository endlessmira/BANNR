import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

test('carousel set: every layer runs across all slides; slides hold the content; all layers change together', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Carousel Set', exact: true }).click();
  const set = page.locator('.canvas-render .bcs');
  await expect(set.locator('.bcs-l')).toHaveCount(1);
  await expect(set.locator('.bcs-c')).toHaveCount(3);
  await expect(page.getByRole('combobox', { name: 'Between slides', exact: true })).toHaveCount(0);
  await page.getByLabel('Auto-advance', { exact: true }).uncheck();

  // A new layer is created on every slide.
  await page.getByRole('button', { name: '+ Add layer', exact: true }).click();
  await expect(set.locator('.bcs-l')).toHaveCount(2);
  await expect(set.locator('.bcs-l[data-l="1"] .bcs-c')).toHaveCount(3);

  // The layer's type is set once; each slide holds its own text.
  await page.getByLabel('Layer 2 · Type', { exact: true }).selectOption('text');
  await expect(set.locator('.bcs-l[data-l="1"] .bcs-t')).toHaveCount(3);
  await page.getByRole('tab', { name: 'Slide 2', exact: true }).click();
  await page.getByLabel('Slide 2 · Layer 2 · Text', { exact: true }).fill('Hello set');
  await expect(set.locator('.bcs-l[data-l="1"] .bcs-c[data-s="1"]')).toContainText('Hello set');
  await expect(set.locator('.bcs-l[data-l="1"] .bcs-c[data-s="0"]')).not.toContainText('Hello set');

  // A new slide gets a spot for every layer.
  await page.getByRole('button', { name: 'Add slide', exact: true }).click();
  await expect(set.locator('.bcs-c')).toHaveCount(8);

  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const frame = page.frameLocator('.preview-frame');
  await expect(frame.locator('.bcs-l[data-l="0"] .bcs-c[data-s="0"]')).toHaveClass(/bcs-on/);
  await frame.locator('.bcs-next').click();
  for (const l of ['0', '1']) {
    await expect(frame.locator(`.bcs-l[data-l="${l}"] .bcs-c[data-s="1"]`)).toHaveClass(/bcs-on/);
    await expect(frame.locator(`.bcs-l[data-l="${l}"] .bcs-c[data-s="0"]`)).not.toHaveClass(/bcs-on/);
  }
  await expect(page.locator('.events-log')).toContainText('slide_change');
  await expect(page.locator('.toast')).toHaveCount(0);
});
