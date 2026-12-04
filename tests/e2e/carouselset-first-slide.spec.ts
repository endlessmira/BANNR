import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

const running = () => document.getAnimations()
  .filter((a) => ((a as unknown as { animationName?: string }).animationName ?? '').startsWith('bcs-')).length;

test('carousel set: layer transitions play between slides only, never on the first slide', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Carousel Set', exact: true }).click();
  await page.getByLabel('Layer 1 · Transition', { exact: true }).selectOption('slide-up');

  // Edit mode: switching slide tabs does not animate.
  await page.getByRole('tab', { name: 'Slide 2', exact: true }).click();
  await expect(page.locator('.canvas-render .bcs-c.bcs-on[data-s="1"]')).toHaveCount(1);
  expect(await page.evaluate(running)).toBe(0);
  await page.getByRole('tab', { name: 'Slide 1', exact: true }).click();

  // Preview: the first slide sits still; the next slide change plays the transition.
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const iframe = page.locator('.preview-frame');
  await expect(iframe).toBeVisible();
  const frame = (await (await iframe.elementHandle())!.contentFrame())!;
  await expect(frame.locator('.bcs-c.bcs-on[data-s="0"]')).toHaveCount(1);
  await page.waitForTimeout(300);
  expect(await frame.evaluate(running)).toBe(0);
  await expect(frame.locator('.bcs.bcs-anim')).toHaveCount(0);

  await frame.locator('.bcs-next').click();
  await expect(frame.locator('.bcs.bcs-anim')).toHaveCount(1);
  await expect.poll(() => frame.evaluate(running)).toBeGreaterThan(0);
});
