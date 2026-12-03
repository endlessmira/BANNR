import { expect, test } from '@playwright/test';
import { addAt, field, newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

test('opacity has a slider in Layout that stays in sync with its box', async ({ page }) => {
  await newProject(page);
  await addAt(page, 'Add shape', 20, 20);
  const layout = page.locator('[data-title="Layout"]');
  const slider = layout.getByRole('slider', { name: 'Opacity slider', exact: true });
  const box = field(page, 'Opacity');
  await expect(slider).toHaveValue('100');
  await slider.fill('40');
  await expect(box).toHaveValue('40');
  await box.fill('70');
  await expect(slider).toHaveValue('70');
  // Arrow keys move the slider, not the layer.
  await slider.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(box).toHaveValue('69');
  await expect(page.locator('.hitbox[data-selected="true"]')).toHaveCSS('left', '20px');
});

test('an out-of-range % explains the range and keeps the last valid value', async ({ page }) => {
  await newProject(page);
  await addAt(page, 'Add shape', 20, 20);
  const layout = page.locator('[data-title="Layout"]');
  const box = field(page, 'Opacity');
  await box.fill('150');
  await expect(layout.getByRole('alert')).toHaveText('Enter a value from 0 to 100%.');
  await expect(box).toHaveAttribute('aria-invalid', 'true');
  await expect(layout.getByRole('slider', { name: 'Opacity slider', exact: true })).toHaveValue('100');
  await box.blur();
  await expect(box).toHaveValue('100');
  await expect(layout.getByRole('alert')).toHaveCount(0);
});

test('colour opacity is a slider right under its colour', async ({ page }) => {
  await newProject(page);
  await addAt(page, 'Add shape', 20, 20);
  await page.getByRole('button', { name: 'Fill', exact: true }).click();
  const slider = page.getByRole('slider', { name: 'Fill color opacity slider', exact: true });
  await slider.fill('40');
  await expect(page.getByRole('spinbutton', { name: 'Fill color opacity', exact: true })).toHaveValue('40');
  await expect(page.locator('.canvas-render .el-shape')).toHaveCSS('background-color', 'rgba(242, 169, 2, 0.4)');
  const hex = (await page.getByRole('textbox', { name: 'Fill color', exact: true }).boundingBox())!;
  const s = (await slider.boundingBox())!;
  expect(s.y).toBeGreaterThan(hex.y);
  expect(s.y - (hex.y + hex.height)).toBeLessThan(48);
});

test('pulse strength (%) has a slider', async ({ page }) => {
  await newProject(page);
  await addAt(page, 'Add text', 20, 20);
  await page.getByLabel('Emphasis', { exact: true }).selectOption('pulse');
  await expect(page.getByRole('slider', { name: 'Emphasis size slider', exact: true })).toHaveValue('8');
});

test('typography keeps related settings on shared rows', async ({ page }) => {
  await newProject(page);
  await addAt(page, 'Add text', 20, 20);
  const top = async (name: string, role: 'combobox' | 'spinbutton') =>
    (await page.getByRole(role, { name, exact: true }).boundingBox())!.y;
  const weight = await top('Weight', 'combobox');
  expect(Math.abs(weight - (await top('Style', 'combobox')))).toBeLessThan(4);
  expect(weight).toBeLessThan(await top('Font size', 'spinbutton'));
  const align = await top('Align', 'combobox');
  expect(Math.abs(align - (await top('Vertical', 'combobox')))).toBeLessThan(4);
});
