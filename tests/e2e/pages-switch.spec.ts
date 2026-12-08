import { type Page, expect, test } from '@playwright/test';
import { addAt, newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

const tab = (page: Page, name: string) => page.getByRole('tablist', { name: 'Pages' }).getByRole('tab', { name, exact: true });

/** A shape on page 1, a text on page 2, then nothing selected (the size settings show). */
async function twoPages(page: Page): Promise<void> {
  await newProject(page);
  await addAt(page, 'Add shape', 20, 20);
  await expect(page.getByRole('combobox', { name: 'Final page', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Add a page', exact: true }).click();
  await page.getByRole('menuitem', { name: 'New empty page', exact: true }).click();
  await addAt(page, 'Add text', 40, 40);
  await page.locator('.stage').click({ position: { x: 5, y: 5 } });
  await expect(page.locator('.props-title')).toHaveText('Banner 480×480');
}

test('pages: size settings show the page timers (off), the transition and the final page (the last)', async ({ page }) => {
  await twoPages(page);
  const fin = page.getByRole('combobox', { name: 'Final page', exact: true });
  await expect(fin.locator('option:checked')).toHaveText('Page 2');
  await expect(page.getByText('Final page after 30 s')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Page 1: switch after a set time', exact: true })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Page 2: switch after a set time', exact: true })).not.toBeChecked();
  const tr = page.getByRole('combobox', { name: 'Page transition', exact: true });
  await expect(tr).toHaveValue('fade');
  await expect(page.getByRole('spinbutton', { name: 'Transition duration', exact: true })).toHaveValue('0.5');
  await tr.selectOption('none');
  await expect(page.getByRole('spinbutton', { name: 'Transition duration', exact: true })).toHaveCount(0);
});

test('pages: a page timer switches to the next page in the preview', async ({ page }) => {
  await twoPages(page);
  await page.getByRole('combobox', { name: 'Page transition', exact: true }).selectOption('none');
  await page.getByRole('checkbox', { name: 'Page 1: switch after a set time', exact: true }).check();
  const after = page.getByRole('spinbutton', { name: 'Page 1 switches after', exact: true });
  await after.fill('1');
  await after.blur();
  await expect(page.getByRole('combobox', { name: 'Page 1 switches to', exact: true }).locator('option:checked')).toHaveText('Page 2');
  await tab(page, 'Page 1').click();
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const frame = page.frameLocator('.preview-frame');
  await expect(frame.locator('.bannr-page')).toHaveCount(2);
  await expect(frame.locator('.bannr-page').nth(1)).toHaveAttribute('data-on', '', { timeout: 6000 });
  await expect(frame.locator('.bannr-page').first()).not.toHaveAttribute('data-on', '');
  await expect(page.locator('.events-log')).toContainText('page_2');
});
