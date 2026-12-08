import { type Page, expect, test } from '@playwright/test';
import { newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

async function addGradient(page: Page): Promise<void> {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Animated Gradient', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Motion', exact: true })).toBeVisible();
}

test('animated gradient: Motion is Sweep or Rotation, each with its own settings', async ({ page }) => {
  await addGradient(page);
  const motion = page.getByRole('combobox', { name: 'Motion', exact: true });
  await expect(motion).toHaveValue('sweep');
  await expect(motion.locator('option')).toHaveCount(2);
  await expect(page.getByRole('slider', { name: 'Seconds per sweep', exact: true })).toBeVisible();
  await expect(page.getByRole('spinbutton', { name: 'Seconds per rotation', exact: true })).toHaveCount(0);

  await motion.selectOption('rotate');
  await expect(page.getByRole('slider', { name: 'Seconds per sweep', exact: true })).toHaveCount(0);
  await expect(page.getByRole('spinbutton', { name: 'Seconds per rotation', exact: true })).toHaveValue('6');
  await expect(page.getByRole('spinbutton', { name: 'Rotations', exact: true })).toHaveValue('4');
});

test('animated gradient: Rotation loops the colours in the preview', async ({ page }) => {
  await addGradient(page);
  await page.getByRole('combobox', { name: 'Motion', exact: true }).selectOption('rotate');
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const frame = page.frameLocator('.preview-frame');
  const strip = frame.locator('.bc-grad-s');
  await expect(strip).toHaveCSS('animation-name', 'bc-grad-cycle');
  // 480 × 480 banner: diagonal 678.8 px, rounded up, + 2 px = 681 px; the strip holds two rounds.
  await expect(frame.locator('.bc-grad-f')).toHaveCSS('width', '681px');
  await expect(strip).toHaveCSS('width', '1362px');
});

test('animated gradient: only as many colour fields as the Colours slider picks', async ({ page }) => {
  await addGradient(page);
  const colour = (n: number) => page.getByRole('textbox', { name: 'Colour ' + n, exact: true });
  await expect(colour(3)).toBeVisible();
  await expect(colour(4)).toHaveCount(0);
  await expect(colour(5)).toHaveCount(0);
  const count = page.getByRole('spinbutton', { name: 'Colours value', exact: true });
  await count.fill('5');
  await count.blur();
  await expect(colour(5)).toBeVisible();
  await count.fill('2');
  await count.blur();
  await expect(colour(2)).toBeVisible();
  await expect(colour(3)).toHaveCount(0);
});
