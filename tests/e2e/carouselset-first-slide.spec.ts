import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

// CSS transitions running inside a Carousel Set.
const moving = () => document.getAnimations().filter((a) => {
  const t = (a.effect as KeyframeEffect | null)?.target;
  return a.constructor.name === 'CSSTransition' && t instanceof Element && !!t.closest('.bcs');
}).length;

test('carousel set: layers move like the Carousel, between slides only', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Carousel Set', exact: true }).click();
  await page.getByLabel('Layer 1 · Transition', { exact: true }).selectOption('slide-left');

  // Edit mode: switching slide tabs does not animate.
  await page.getByRole('tab', { name: 'Slide 2', exact: true }).click();
  await expect(page.locator('.canvas-render .bcs-c.bcs-on[data-s="1"]')).toHaveCount(1);
  expect(await page.evaluate(moving)).toBe(0);
  await page.getByRole('tab', { name: 'Slide 1', exact: true }).click();

  // Preview: the first slide sits still; the next slide pushes it out to the left, like the Carousel.
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const iframe = page.locator('.preview-frame');
  await expect(iframe).toBeVisible();
  const frame = (await (await iframe.elementHandle())!.contentFrame())!;
  const inline = (s: number) => frame.locator(`.bcs-l[data-l="0"] .bcs-c[data-s="${s}"]`)
    .evaluate((e) => (e as HTMLElement).style.transform);
  await expect.poll(() => inline(0)).toBe('translateX(0%)');
  await page.waitForTimeout(300);
  expect(await frame.evaluate(moving)).toBe(0);

  await frame.locator('.bcs-next').click();
  await expect.poll(() => inline(0)).toBe('translateX(-100%)');
  await expect.poll(() => inline(1)).toBe('translateX(0%)');
});
