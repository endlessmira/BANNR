import { expect, test, type Page } from '@playwright/test';
import { addAt, newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

const box = async (page: Page, name: string) => (await page.getByRole('combobox', { name, exact: true }).boundingBox())!;
const labelOf = async (page: Page, name: string) =>
  (await page.locator('label.sf', { has: page.getByRole('combobox', { name, exact: true }) }).locator(':scope > span').boundingBox())!;

test('typography: Weight / Style and Align / Vertical sit side by side without overlapping', async ({ page }) => {
  await newProject(page);
  await addAt(page, 'Add text', 20, 20);
  for (const [a, b] of [['Weight', 'Style'], ['Align', 'Vertical']] as const) {
    const left = await box(page, a);
    const right = await labelOf(page, b);
    expect(Math.abs(left.y - (await box(page, b)).y)).toBeLessThan(4);
    expect(left.x + left.width).toBeLessThanOrEqual(right.x);
  }
  const over = await page.locator('.panel-right').evaluate((e) => e.scrollWidth - e.clientWidth);
  expect(over).toBeLessThanOrEqual(1);
});
