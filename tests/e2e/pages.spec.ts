import { type Page, expect, test } from '@playwright/test';
import { addAt, newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

const tab = (page: Page, name: string) => page.getByRole('tablist', { name: 'Pages' }).getByRole('tab', { name, exact: true });

async function addPage(page: Page, how: 'New empty page' | 'Duplicate this page'): Promise<void> {
  await page.getByRole('button', { name: 'Add a page', exact: true }).click();
  await page.getByRole('menuitem', { name: how, exact: true }).click();
}

test('pages: a new empty page has no layers; each page keeps its own layers', async ({ page }) => {
  await newProject(page);
  await addAt(page, 'Add shape', 20, 20);
  await expect(tab(page, 'Page 1')).toHaveAttribute('aria-selected', 'true');
  await addPage(page, 'New empty page');
  await expect(tab(page, 'Page 2')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.hitbox')).toHaveCount(0);
  await expect(page.locator('.canvas-render .el-shape')).toHaveCount(0);
  await addAt(page, 'Add text', 40, 40);
  await expect(page.locator('.hitbox')).toHaveCount(1);
  await tab(page, 'Page 1').click();
  await expect(page.locator('.canvas-render .el-shape')).toHaveCount(1);
  await expect(page.locator('.hitbox')).toHaveCount(1);
});

test('pages: duplicate a page, copy a layer to another page, rename and delete a page', async ({ page }) => {
  await newProject(page);
  await addAt(page, 'Add shape', 20, 20);
  await addPage(page, 'Duplicate this page');
  await expect(tab(page, 'Page 2')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.canvas-render .el-shape')).toHaveCount(1);
  await addAt(page, 'Add text', 200, 200);
  await page.locator('.hitbox[data-selected="true"]').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Copy to Page 1', exact: true }).click();
  await expect(tab(page, 'Page 2')).toHaveAttribute('aria-selected', 'true');
  await tab(page, 'Page 1').click();
  await expect(page.locator('.hitbox')).toHaveCount(2);

  await tab(page, 'Page 2').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Rename', exact: true }).click();
  const name = page.getByRole('textbox', { name: 'Page name', exact: true });
  await name.fill('Offer');
  await name.press('Enter');
  await expect(tab(page, 'Offer')).toBeVisible();
  await tab(page, 'Offer').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Delete page', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete page', exact: true }).click();
  await expect(page.getByRole('tablist', { name: 'Pages' }).getByRole('tab')).toHaveCount(1);
  await expect(page.locator('.hitbox')).toHaveCount(2);
});
