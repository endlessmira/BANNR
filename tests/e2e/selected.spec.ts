import { expect, test, type Locator } from '@playwright/test';

const SEL_BG = 'rgb(59, 46, 23)';
const INK = 'rgb(236, 236, 241)';
const AMBER = 'rgb(242, 169, 2)';

const look = (l: Locator) => l.evaluate(async (e) => {
  // Wait for colour transitions (120 ms) to finish, so we read the final colours.
  await Promise.all(e.getAnimations().map((a) => a.finished.catch(() => undefined)));
  const c = getComputedStyle(e);
  const a = getComputedStyle(e, '::after');
  return { bg: c.backgroundColor, ink: c.color, shadow: c.boxShadow, line: a.content !== 'none' ? a.backgroundColor : '' };
});

test('every selected item has the same look: selection colour, ink text, amber marker', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '+ New project' }).click();
  await page.getByLabel('Client name', { exact: true }).fill('Test client');
  await page.getByLabel('Adform').check();
  const platform = await look(page.locator('.platform-option[data-selected="true"]').first());
  expect(platform).toMatchObject({ bg: SEL_BG, ink: INK });
  expect(platform.shadow).toContain(AMBER);

  await page.getByRole('button', { name: 'Create project' }).click();
  await expect(page.locator('.canvas')).toBeVisible();

  const mode = await look(page.locator('.segmented button[aria-pressed="true"]').first());
  expect(mode).toMatchObject({ bg: SEL_BG, ink: INK, line: AMBER });

  const comps = page.getByTitle('Add a component', { exact: true });
  await comps.click();
  await expect(comps).toHaveAttribute('aria-pressed', 'true');
  expect(await look(comps)).toMatchObject({ bg: SEL_BG, ink: INK, line: AMBER });

  await page.locator('.comp-panel').getByRole('button', { name: 'Carousel Set', exact: true }).click();
  const tab = page.getByRole('tab', { name: 'Slide 1', exact: true });
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  expect(await look(tab)).toMatchObject({ bg: SEL_BG, ink: INK, line: AMBER });

  const layer = await look(page.locator('.layer[data-selected="true"]').first());
  expect(layer).toMatchObject({ bg: SEL_BG, ink: INK });
  expect(layer.shadow).toContain(AMBER);
});

test('primary actions stay solid amber', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: '+ New project' })).toHaveCSS('background-color', AMBER);
});
