import { expect, test, type Page } from '@playwright/test';

async function newProjectFor(page: Page, opts: { name: string; newClient?: string; via?: string }) {
  await page.goto('/');
  if (opts.via) await page.getByRole('button', { name: `New project for ${opts.via}`, exact: true }).click();
  else await page.getByRole('button', { name: '+ New project' }).click();
  if (opts.via) await expect(page.getByRole('combobox', { name: 'Client', exact: true })).not.toHaveValue('');
  await page.getByLabel('Project name').fill(opts.name);
  if (opts.newClient) await page.getByLabel('Client name', { exact: true }).fill(opts.newClient);
  await page.getByLabel('Adform').check();
  await page.getByRole('button', { name: 'Create project' }).click();
  await expect(page.locator('.canvas')).toBeVisible();
}

test('projects belong to clients: clients A–Z, projects newest first, recent on top', async ({ page }) => {
  // The dialog asks for a client before it can create a project.
  await page.goto('/');
  await page.getByRole('button', { name: '+ New project' }).click();
  await page.getByLabel('Adform').check();
  await expect(page.getByRole('button', { name: 'Choose a client to continue' })).toBeDisabled();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();

  await newProjectFor(page, { name: 'Zed project', newClient: 'Zeta' });

  // Add a client from the home screen; duplicates are refused.
  await page.goto('/');
  await page.getByRole('button', { name: '+ New client', exact: true }).click();
  await page.getByLabel('New client name', { exact: true }).fill('acme');
  await page.getByRole('button', { name: 'Add client', exact: true }).click();
  await page.getByRole('button', { name: '+ New client', exact: true }).click();
  await page.getByLabel('New client name', { exact: true }).fill('ZETA');
  await page.getByRole('button', { name: 'Add client', exact: true }).click();
  await expect(page.locator('.client-add').getByRole('alert')).toHaveText('A client called "Zeta" already exists.');
  await page.locator('.client-add').getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.locator('.client-sec h2')).toHaveText(['acme', 'Zeta']);

  await newProjectFor(page, { name: 'First', via: 'acme' });
  await newProjectFor(page, { name: 'Second', via: 'acme' });

  await page.goto('/');
  await expect(page.getByRole('region', { name: 'acme', exact: true }).locator('.card-name')).toHaveText(['Second', 'First']);
  await expect(page.locator('.recent-card b')).toHaveText(['Second', 'First', 'Zed project']);

  // Move a project to another client.
  await page.getByRole('combobox', { name: 'Client for First', exact: true }).selectOption({ label: 'Zeta' });
  await expect(page.getByRole('region', { name: 'Zeta', exact: true }).locator('.card-name')).toHaveText(['First', 'Zed project']);

  // Deleting a client keeps its projects, under "No client".
  await page.getByRole('button', { name: 'Delete client Zeta', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete client', exact: true }).click();
  await expect(page.locator('.client-sec h2')).toHaveText(['acme', 'No client']);
  await expect(page.getByRole('region', { name: 'No client', exact: true }).locator('.card-name')).toHaveText(['First', 'Zed project']);
});
