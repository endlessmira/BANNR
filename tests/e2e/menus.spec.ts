import { expect, test } from '@playwright/test';
import { addAt, newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

test('canvas: right-click a layer for a BANNR menu; keys stay in the menu', async ({ page }) => {
  await newProject(page);
  await addAt(page, 'Add shape', 40, 40);
  const hit = page.locator('.hitbox[data-name="Rectangle"]');
  await hit.click({ button: 'right' });
  const menu = page.getByRole('menu');
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'Copy', exact: true })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('menuitem', { name: 'Cut', exact: true })).toBeFocused();
  await expect(menu.getByRole('menuitem', { name: 'Group', exact: true })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(page.locator('.hitbox[data-selected="true"]')).toHaveCount(1);

  await hit.click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Duplicate', exact: true }).click();
  await expect(page.locator('.hitbox')).toHaveCount(2);
});

test('layers panel: right-click a row to rename or delete', async ({ page }) => {
  await newProject(page);
  await addAt(page, 'Add shape', 40, 40);
  const row = page.locator('.layer', { hasText: 'Rectangle' }).first();
  await row.click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Rename', exact: true }).click();
  await expect(page.locator('.layer-input')).toBeFocused();
  await page.keyboard.press('Escape');
  await row.click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Delete layer', exact: true }).click();
  await expect(page.locator('.hitbox')).toHaveCount(0);
});

test('home: right-click a project; deleting asks with a BANNR popup', async ({ page }) => {
  await newProject(page);
  await page.goto('/');
  const card = page.locator('.client-sec .card', { hasText: 'Untitled banner' });
  await card.click({ button: 'right', position: { x: 8, y: 8 } });
  await page.getByRole('menuitem', { name: 'Delete project', exact: true }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('Delete "Untitled banner"?');
  await expect(dialog.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(card).toHaveCount(1);

  await card.click({ button: 'right', position: { x: 8, y: 8 } });
  await page.getByRole('menuitem', { name: 'Delete project', exact: true }).click();
  await dialog.getByRole('button', { name: 'Delete project', exact: true }).click();
  await expect(card).toHaveCount(0);
});

test('dropdowns use the BANNR look', async ({ page }) => {
  await newProject(page);
  await addAt(page, 'Add text', 20, 20);
  const sel = page.getByRole('combobox', { name: 'Entrance', exact: true });
  const look = await sel.evaluate((e) => { const c = getComputedStyle(e); return { app: c.appearance, edge: c.borderTopColor }; });
  expect(['none', 'base-select']).toContain(look.app);
  expect(look.edge).toBe('rgb(116, 116, 127)');
  await sel.selectOption('fade');
  await expect(sel).toHaveValue('fade');
});
