import { type Page, expect, test } from '@playwright/test';
import { addAt, newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

const tab = (page: Page, name: string) => page.getByRole('tablist', { name: 'Pages' }).getByRole('tab', { name, exact: true });

test('pages: Lens Reveal On finish switches to Page 2 after its reveal', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Lens Reveal', exact: true }).click();
  await page.getByRole('button', { name: 'Add a page', exact: true }).click();
  await page.getByRole('menuitem', { name: 'New empty page', exact: true }).click();
  await addAt(page, 'Add text', 40, 40);
  await tab(page, 'Page 1').click();
  await page.locator('.hitbox[data-name="Lens Reveal"]').click();

  const onFinish = page.getByRole('combobox', { name: 'On finish', exact: true });
  await expect(onFinish).toHaveValue('none');
  await expect(page.getByRole('combobox', { name: 'Switch to', exact: true })).toHaveCount(0);
  await onFinish.selectOption('page');
  const to = page.getByRole('combobox', { name: 'Switch to', exact: true });
  await expect(to.locator('option')).toHaveText(['Next page', 'Page 1', 'Page 2']);
  await to.selectOption({ label: 'Page 2' });
  const wait = page.getByRole('spinbutton', { name: 'Wait before switching', exact: true });
  await wait.fill('0');
  await wait.blur();
  await page.getByLabel('Reveal time', { exact: true }).check();
  const after = page.getByRole('spinbutton', { name: 'Time without interaction', exact: true });
  await after.fill('1');
  await after.blur();

  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const frame = page.frameLocator('.preview-frame');
  await expect(frame.locator('.bannr-page')).toHaveCount(2);
  await expect(frame.locator('.bannr-page').nth(1)).toHaveAttribute('data-on', '', { timeout: 6000 });
  await expect(page.locator('.events-log')).toContainText('reveal_complete');
  await expect(page.locator('.events-log')).toContainText('page_2');
});
