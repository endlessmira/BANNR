import { expect, test, type Page } from '@playwright/test';
import { newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

async function addGesture(page: Page): Promise<void> {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Gesture', exact: true }).click();
  await expect(page.locator('[data-cs-group="appearance"]')).toBeVisible();
}

test('component settings: fill, stroke and shadow each start on a new line', async ({ page }) => {
  await addGesture(page);
  const look = page.locator('[data-cs-group="appearance"]');
  await expect(look.getByRole('heading', { name: 'Appearance', exact: true })).toBeVisible();
  const fill = page.locator('[data-cs-row="fill"]');
  const stroke = page.locator('[data-cs-row="stroke"]');
  await expect(fill.getByRole('textbox', { name: 'Fill colour', exact: true })).toBeVisible();
  await expect(fill.getByRole('combobox')).toHaveCount(0);

  const sc = (await stroke.getByRole('textbox', { name: 'Stroke colour', exact: true }).boundingBox())!;
  const sw = (await stroke.getByRole('spinbutton', { name: 'Stroke width', exact: true }).boundingBox())!;
  expect(Math.abs(sc.y - sw.y)).toBeLessThan(4);
  const f = (await fill.boundingBox())!;
  expect(sc.y).toBeGreaterThanOrEqual(f.y + f.height - 1);

  const general = page.locator('[data-cs-group="general"]');
  await expect(general.getByRole('combobox', { name: 'Cursor', exact: true })).toBeVisible();
  await expect(general.getByRole('spinbutton', { name: 'Cursor size', exact: true })).toBeVisible();
});

test('component settings: position and timing are grouped', async ({ page }) => {
  await addGesture(page);
  const pos = page.locator('[data-cs-group="position"]');
  for (const n of ['Position X', 'Position Y', 'Movement size']) {
    await expect(pos.getByRole('spinbutton', { name: n, exact: true })).toBeVisible();
  }
  const timing = page.locator('[data-cs-group="timing"]');
  for (const n of ['One movement', 'Repeats', 'Pause', 'Appear after', 'Stop after']) {
    await expect(timing.getByRole('spinbutton', { name: n, exact: true })).toBeVisible();
  }
});

test('searching component settings shows only the matching settings', async ({ page }) => {
  await addGesture(page);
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
