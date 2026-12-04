import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

test('gesture: Position X and Y share a line; number boxes have one common width', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Gesture', exact: true }).click();
  const box = async (name: string) => (await page.getByRole('spinbutton', { name, exact: true }).boundingBox())!;

  const x = await box('Position X');
  const y = await box('Position Y');
  expect(Math.abs(x.y - y.y)).toBeLessThan(4);
  expect(y.x).toBeGreaterThan(x.x + x.width);

  const widths = await Promise.all(['Position X', 'Movement size', 'Pause', 'Stop after'].map(async (n) => Math.round((await box(n)).width)));
  expect(new Set(widths).size).toBe(1);
  expect(widths[0]).toBeLessThanOrEqual(100);
  expect(widths[0]).toBeGreaterThanOrEqual(64);
});
