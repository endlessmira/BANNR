import { type Page, expect, test } from '@playwright/test';
import { newProject } from './helpers';

const num = (page: Page, name: string) => page.getByRole('spinbutton', { name, exact: true });

test('a carousel fills the master; its arrows and dots can be restyled and placed at X / Y', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Carousel', exact: true }).click();
  await expect(page.locator('.hitbox[data-name="Carousel"]')).toHaveCSS('width', '480px');
  await expect(page.locator('.hitbox[data-name="Carousel"]')).toHaveCSS('height', '480px');

  const prev = page.locator('.canvas-render .bcc-prev');
  const next = page.locator('.canvas-render .bcc-next');
  await expect(next).toHaveCSS('right', '0px'); // default: flush with the left and right edges
  await page.getByLabel('Arrow background', { exact: true }).fill('#ff0000');
  await expect(next).toHaveCSS('background-color', 'rgb(255, 0, 0)');

  await page.getByLabel('Arrow placement', { exact: true }).selectOption('xy');
  await num(page, 'Arrow X').fill('20');
  await num(page, 'Arrow Y').fill('30');
  await num(page, 'Arrow distance').fill('10');
  await expect(prev).toHaveCSS('left', '20px');
  await expect(prev).toHaveCSS('top', '30px');
  await expect(next).toHaveCSS('left', '58px'); // 20 + 28 (arrow size) + 10

  await page.getByLabel('Dot position', { exact: true }).selectOption('xy');
  await num(page, 'Dot X').fill('100');
  await num(page, 'Dot Y').fill('200');
  const dots = page.locator('.canvas-render .bcc-dots');
  await expect(dots).toHaveCSS('left', '100px');
  await expect(dots).toHaveCSS('top', '200px');

  await page.getByLabel('Active dot colour', { exact: true }).fill('#00ff00');
  await expect(page.locator('.canvas-render .bcc-dot.bcc-on')).toHaveCSS('background-color', 'rgb(0, 255, 0)');

  await page.getByLabel('Arrows', { exact: true }).uncheck();
  await expect(num(page, 'Arrow X')).toHaveCount(0); // hidden together with Arrows
});
