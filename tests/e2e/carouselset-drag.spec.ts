import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

test('carousel set: dragging moves the layers with the pointer, like the Carousel', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Carousel Set', exact: true }).click();
  await page.getByLabel('Auto-advance', { exact: true }).uncheck();
  await page.getByLabel('Layer 1 · Transition', { exact: true }).selectOption('slide-left');
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();

  const iframe = page.locator('.preview-frame');
  await expect(iframe).toBeVisible();
  const frame = (await (await iframe.elementHandle())!.contentFrame())!;
  const inline = (s: number) => frame.locator(`.bcs-l[data-l="0"] .bcs-c[data-s="${s}"]`)
    .evaluate((e) => (e as HTMLElement).style.transform);
  await expect.poll(() => inline(0)).toBe('translateX(0%)');

  const box = (await frame.locator('.bcs').boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.7, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.3, y, { steps: 8 });
  // Mid-drag: slide 1 has partly left, slide 2 is partly in.
  await expect.poll(() => inline(0)).toMatch(/^translateX\(-\d/);
  expect(await inline(0)).not.toBe('translateX(-100%)');
  await page.mouse.up();
  await expect.poll(() => inline(0)).toBe('translateX(-100%)');
  await expect.poll(() => inline(1)).toBe('translateX(0%)');
});
