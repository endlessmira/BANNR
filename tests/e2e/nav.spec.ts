import { type Page, expect, test } from '@playwright/test';
import { newProject } from './helpers';

const num = (page: Page, name: string) => page.getByRole('spinbutton', { name, exact: true });

test('carousel arrows: icon only, X / Y and distance in %; dots at X / Y', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Carousel', exact: true }).click();
  await expect(page.locator('.hitbox[data-name="Carousel"]')).toHaveCSS('width', '480px');
  await expect(page.locator('.hitbox[data-name="Carousel"]')).toHaveCSS('height', '480px');
  await expect(page.getByLabel('Arrow style', { exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Arrow placement', { exact: true })).toHaveCount(0);

  // Defaults: X 50 %, Y 50 %, the pair covers 90 % of 480 = 432 px; chevron 28 px tall, 14 px wide
  const prev = page.locator('.canvas-render .bcc-prev');
  const next = page.locator('.canvas-render .bcc-next');
  await expect(prev).toHaveCSS('width', '14px');
  await expect(prev).toHaveCSS('left', '24px');
  await expect(next).toHaveCSS('left', '442px');
  await expect(prev).toHaveCSS('top', '226px');

  await num(page, 'Arrow distance').fill('100');
  await expect(prev).toHaveCSS('left', '0px');
  await expect(next).toHaveCSS('left', '466px'); // right side exactly at 480

  await num(page, 'Arrow distance').fill('90');
  await num(page, 'Arrow X').fill('0');
  await num(page, 'Arrow Y').fill('0');
  await expect(prev).toHaveCSS('left', '0px');
  await expect(next).toHaveCSS('left', '418px');
  await expect(prev).toHaveCSS('top', '0px');

  await page.getByLabel('Dot position', { exact: true }).selectOption('xy');
  await num(page, 'Dot X').fill('0');
  await num(page, 'Dot Y').fill('0');
  const dots = page.locator('.canvas-render .bcc-dots');
  await expect(dots).toHaveCSS('left', '0px');
  await expect(dots).toHaveCSS('top', '0px');

  await page.getByLabel('Active dot colour', { exact: true }).fill('#00ff00');
  await expect(page.locator('.canvas-render .bcc-dot.bcc-on')).toHaveCSS('background-color', 'rgb(0, 255, 0)');

  await page.getByLabel('Arrows', { exact: true }).uncheck();
  await expect(num(page, 'Arrow X')).toHaveCount(0); // hidden together with Arrows
});
