import { expect, test } from '@playwright/test';
import { addAt, field, newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

test('properties: an on/off setting heads a card with the settings it controls', async ({ page }) => {
  await newProject(page);
  await page.getByLabel('Add border').check();
  const border = page.locator('[data-ps-switch="border"]');
  await expect(border).toHaveAttribute('data-on', 'true');
  await expect(border.getByRole('spinbutton', { name: 'Border width', exact: true })).toBeVisible();

  await addAt(page, 'Add shape', 20, 20);
  await page.getByRole('button', { name: 'Stroke', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Stroke', exact: true }).check();
  const stroke = page.locator('[data-ps-switch="stroke"]');
  await expect(stroke.getByRole('spinbutton', { name: 'Stroke width', exact: true })).toBeVisible();
  await expect(stroke.getByRole('textbox', { name: 'Stroke color', exact: true })).toBeVisible();

  await addAt(page, 'Add text', 40, 40);
  await page.getByRole('checkbox', { name: 'Text shadow', exact: true }).check();
  const ts = page.locator('[data-ps-switch="text-shadow"]');
  await expect(ts.getByRole('spinbutton', { name: 'Text shadow X', exact: true })).toBeVisible();
  const cs = (await page.getByRole('combobox', { name: 'Case', exact: true }).boundingBox())!;
  expect((await ts.boundingBox())!.y).toBeGreaterThan(cs.y + cs.height - 1);
});

test('a size can have its own click-through URL; the preview uses it', async ({ page }) => {
  await newProject(page);
  await expect(page.locator('.props-title')).toHaveText('Banner 480×480');
  await page.getByRole('textbox', { name: 'Click-through URL', exact: true }).fill('https://all.example.com/');
  await page.getByLabel('Different URL for 480×480').check();
  const card = page.locator('[data-ps-switch="size-url"]');
  await expect(card).toContainText('Empty: 480×480 uses the URL above.');
  const own = page.getByRole('textbox', { name: 'Click-through URL for 480×480', exact: true });
  await own.fill('https://size.example.com/');
  await own.blur();
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const iframe = page.locator('.preview-frame');
  await expect(iframe).toBeVisible();
  await expect(async () => {
    await iframe.click({ position: { x: 60, y: 40 } });
    await expect(page.locator('.toast')).toContainText('https://size.example.com/', { timeout: 1000 });
  }).toPass();
});

test('slot pills show image thumbnails', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Carousel', exact: true }).click();
  const dt = await page.evaluateHandle(async () => {
    const cv = document.createElement('canvas');
    cv.width = 4; cv.height = 4;
    cv.getContext('2d')!.fillRect(0, 0, 4, 4);
    const f = await new Promise<File>((res) => cv.toBlob((b) => res(new File([b!], 'red.png', { type: 'image/png' })), 'image/png'));
    const d = new DataTransfer();
    d.items.add(f);
    return d;
  });
  const slot = page.locator('.slot').filter({ has: page.locator('.slot-head', { hasText: 'Slides' }) });
  await slot.dispatchEvent('dragover', { dataTransfer: dt });
  await slot.dispatchEvent('drop', { dataTransfer: dt });
  await expect(slot.locator('.slot-pill img.slot-thumb')).toHaveAttribute('src', /^(blob|data):/);
});

test('export checks have labelled tags', async ({ page }) => {
  await newProject(page);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const warn = page.locator('.check-item[data-level="warning"]', { hasText: 'No landing URL yet' }).first();
  await expect(warn.locator('.check-tag')).toContainText('Warning');
  await expect(warn.locator('.check-tag')).toHaveCSS('color', 'rgb(255, 210, 132)');
});

test('gesture: choosing a motion fills in its tuned settings', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Gesture', exact: true }).click();
  const preset = page.getByRole('combobox', { name: 'Preset', exact: true });
  await expect(field(page, 'Position X')).toHaveValue('50');
  await preset.selectOption('drag');
  await expect(field(page, 'Position X')).toHaveValue('30');
  await expect(field(page, 'Drag to X')).toHaveValue('55');
  await preset.selectOption('tap');
  await expect(field(page, 'Position Y')).toHaveValue('70');
  await expect(field(page, 'Position X')).toHaveValue('50');
});
