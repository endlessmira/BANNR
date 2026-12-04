import { expect, test } from '@playwright/test';

test('new project: Default and Flashtalking are offered; every platform choice is the same size', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '+ New project' }).click();
  const opts = page.locator('.platform-option');
  await expect(opts).toHaveText(['Default', 'Adform', 'Campaign Manager 360', 'Display & Video 360', 'Flashtalking', 'The Trade Desk']);
  const boxes = await opts.evaluateAll((els) => els.map((e) => {
    const r = e.getBoundingClientRect();
    return [Math.round(r.width), Math.round(r.height)] as const;
  }));
  expect(new Set(boxes.map(([w]) => w)).size).toBe(1);
  expect(new Set(boxes.map(([, h]) => h)).size).toBe(1);

  const cancel = (await page.getByRole('button', { name: 'Cancel', exact: true }).boundingBox())!;
  const create = (await page.locator('.modal-actions .primary').boundingBox())!;
  expect(Math.round(cancel.height)).toBe(Math.round(create.height));
});
