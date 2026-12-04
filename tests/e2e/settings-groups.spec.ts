import { expect, test, type Page } from '@playwright/test';
import { newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

async function addComponent(page: Page, name: string): Promise<void> {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name, exact: true }).click();
  await expect(page.locator('[data-cs-group]').first()).toBeVisible();
}

test('gesture: fill and stroke each start on a new line; a colour fits on one line', async ({ page }) => {
  await addComponent(page, 'Gesture');
  await expect(page.locator('[data-cs-group="appearance"]').getByRole('heading', { name: 'Appearance', exact: true })).toBeVisible();
  const fill = page.locator('[data-cs-row="fill"]');
  const stroke = page.locator('[data-cs-row="stroke"]');
  await expect(stroke.getByRole('spinbutton', { name: 'Stroke width', exact: true })).toBeVisible();
  const f = (await fill.boundingBox())!;
  const s = (await stroke.boundingBox())!;
  expect(s.y).toBeGreaterThanOrEqual(f.y + f.height - 1);

  const hex = (await fill.getByRole('textbox', { name: 'Fill colour', exact: true }).boundingBox())!;
  const alpha = (await fill.getByRole('spinbutton', { name: 'Fill colour opacity', exact: true }).boundingBox())!;
  expect(Math.abs(hex.y - alpha.y)).toBeLessThan(6);

  const general = page.locator('[data-cs-group="general"]');
  await expect(general.getByRole('combobox', { name: 'Cursor', exact: true })).toBeVisible();
  await expect(general.getByRole('spinbutton', { name: 'Cursor size', exact: true })).toBeVisible();
});

test('gesture: position and timing are grouped', async ({ page }) => {
  await addComponent(page, 'Gesture');
  const pos = page.locator('[data-cs-group="position"]');
  for (const n of ['Position X', 'Position Y', 'Movement size']) {
    await expect(pos.getByRole('spinbutton', { name: n, exact: true })).toBeVisible();
  }
  const timing = page.locator('[data-cs-group="timing"]');
  for (const n of ['One movement', 'Repeats', 'Pause', 'Appear after', 'Stop after']) {
    await expect(timing.getByRole('spinbutton', { name: n, exact: true })).toBeVisible();
  }
});

test('carousel: arrows and dots are switch cards under Navigation', async ({ page }) => {
  await addComponent(page, 'Carousel');
  const nav = page.locator('[data-cs-group="navigation"]');
  await expect(nav.getByRole('heading', { name: 'Navigation', exact: true })).toBeVisible();
  const arrows = nav.locator('[data-cs-switch="arrows"]');
  await expect(arrows.getByRole('spinbutton', { name: 'Arrow size', exact: true })).toBeVisible();
  await expect(nav.locator('[data-cs-switch="dots"]').getByRole('spinbutton', { name: 'Dot size', exact: true })).toBeVisible();

  await page.getByLabel('Arrows', { exact: true }).uncheck();
  await expect(arrows).toHaveAttribute('data-on', 'false');
  await expect(page.getByRole('spinbutton', { name: 'Arrow size', exact: true })).toHaveCount(0);
  await page.getByLabel('Arrows', { exact: true }).check();
  await expect(arrows).toHaveAttribute('data-on', 'true');

  const interaction = page.locator('[data-cs-group="interaction"]');
  await expect(interaction.getByRole('checkbox', { name: 'Tap opens landing page', exact: true })).toBeVisible();
});

test('searching component settings shows only the matching settings', async ({ page }) => {
  await addComponent(page, 'Gesture');
  const search = page.getByLabel('Find a setting');
  await search.fill('stroke');
  await expect(page.getByRole('spinbutton', { name: 'Stroke width', exact: true })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Fill colour', exact: true })).toBeHidden();
  await expect(page.getByRole('spinbutton', { name: 'Position X', exact: true })).toBeHidden();
  await search.fill('timing');
  await expect(page.getByRole('spinbutton', { name: 'Pause', exact: true })).toBeVisible();
  await search.fill('');
  await expect(page.getByRole('spinbutton', { name: 'Position X', exact: true })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Fill colour', exact: true })).toBeVisible();
});
