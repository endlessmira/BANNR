import { type Page, expect, test } from '@playwright/test';
import { newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

async function addLens(page: Page): Promise<void> {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  const panel = page.locator('.comp-panel');
  await expect(panel.getByRole('button', { name: 'Zoom', exact: true })).toHaveCount(0);
  await panel.getByRole('button', { name: 'Lens Reveal', exact: true }).click();
  await expect(page.getByRole('spinbutton', { name: 'Lens size', exact: true })).toBeVisible();
}

test('lens reveal: no tip text; 150 px lens, 1 px soft edge; Lens shadow under Lens glow; Reveal time has both options', async ({ page }) => {
  await addLens(page);
  await expect(page.getByRole('textbox', { name: 'Tip text', exact: true })).toHaveCount(0);
  await expect(page.locator('.canvas-render .bzm-tip')).toHaveCount(0);
  await expect(page.getByRole('spinbutton', { name: 'Lens size', exact: true })).toHaveValue('150');
  await expect(page.getByRole('spinbutton', { name: 'Soft edge', exact: true })).toHaveValue('1');

  const app = page.locator('[data-cs-group="appearance"]');
  const glowCard = app.locator('[data-cs-switch="glow"]');
  const shadow = app.getByRole('checkbox', { name: 'Lens shadow', exact: true });
  await expect(glowCard).toBeVisible();
  await expect(shadow).toBeVisible();
  const g = (await glowCard.boundingBox())!;
  const s = (await shadow.boundingBox())!;
  expect(s.y).toBeGreaterThanOrEqual(g.y + g.height - 1);
  await page.getByLabel('Lens glow', { exact: true }).check();
  await expect(page.getByRole('spinbutton', { name: 'Glow size', exact: true })).toHaveValue('12');

  const timing = page.locator('[data-cs-group="timing"]');
  const timed = timing.getByRole('checkbox', { name: 'Reveal time', exact: true });
  await expect(timed).not.toBeChecked();
  await expect(page.getByRole('combobox', { name: 'Without interaction', exact: true })).toHaveCount(0);
  await timed.check();
  await expect(timing.getByRole('combobox', { name: 'Without interaction', exact: true })).toHaveValue('on');
  await expect(timing.getByRole('spinbutton', { name: 'Time without interaction', exact: true })).toHaveValue('5');
  await expect(timing.getByRole('combobox', { name: 'After interaction', exact: true })).toHaveValue('on');
  await expect(timing.getByRole('spinbutton', { name: 'Time after interaction', exact: true })).toHaveValue('3');
  await expect(timing.getByRole('combobox', { name: 'Reveal style', exact: true })).toHaveValue('grow');
  await timing.getByRole('combobox', { name: 'After interaction', exact: true }).selectOption('off');
  await expect(page.getByRole('spinbutton', { name: 'Time after interaction', exact: true })).toHaveCount(0);
});

test('lens reveal: hovering opens the lens on the hidden image; a click opens the landing page', async ({ page }) => {
  await addLens(page);
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const frame = page.frameLocator('.preview-frame');
  await expect(frame.locator('.el-component')).toHaveCSS('touch-action', 'pan-y');
  await expect(frame.locator('.bzm')).not.toHaveClass(/bzm-on/);
  const b = (await page.locator('.preview-frame').boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.move(b.x + b.width / 2 + 30, b.y + b.height / 2 + 20, { steps: 5 });
  await expect(frame.locator('.bzm')).toHaveClass(/bzm-on/);
  await expect(page.locator('.events-log')).toContainText('peek');
  await page.locator('.preview-frame').click();
  await expect(page.locator('.toast')).toContainText('Test click');
});

test('lens reveal: the browser applies the lens mask to the top image (editor and preview)', async ({ page }) => {
  await addLens(page);
  // An invalid mask computes to none, so this fails if the mask is dropped.
  await expect(page.locator('.canvas-render .bzm-top')).toHaveCSS('mask-image', /radial-gradient/);
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  await expect(page.frameLocator('.preview-frame').locator('.bzm-top')).toHaveCSS('mask-image', /radial-gradient/);
});

test('lens reveal: without interaction, the hidden image shows on its own', async ({ page }) => {
  await addLens(page);
  await page.getByLabel('Reveal time', { exact: true }).check();
  await page.getByRole('spinbutton', { name: 'Time without interaction', exact: true }).fill('1');
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const frame = page.frameLocator('.preview-frame');
  await expect(frame.locator('.bzm')).toHaveClass(/bzm-done/);
  await expect(page.locator('.events-log')).toContainText('reveal_complete');
});

test('lens reveal: after interaction, the hidden image shows a set time after the first hover', async ({ page }) => {
  await addLens(page);
  await page.getByLabel('Reveal time', { exact: true }).check();
  await page.getByRole('combobox', { name: 'Without interaction', exact: true }).selectOption('off');
  await page.getByRole('spinbutton', { name: 'Time after interaction', exact: true }).fill('1');
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const frame = page.frameLocator('.preview-frame');
  await expect(frame.locator('.el-component')).toHaveCSS('touch-action', 'pan-y');
  await page.waitForTimeout(1500);
  await expect(frame.locator('.bzm')).not.toHaveClass(/bzm-done/);
  const b = (await page.locator('.preview-frame').boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.move(b.x + b.width / 2 + 30, b.y + b.height / 2 + 20, { steps: 5 });
  await expect(frame.locator('.bzm')).toHaveClass(/bzm-done/);
  await expect(page.locator('.events-log')).toContainText('reveal_complete');
});
