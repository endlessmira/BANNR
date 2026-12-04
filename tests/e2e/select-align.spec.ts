import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

test('project cards: Client and Platform dropdowns line up, compact, contents centred', async ({ page }) => {
  await newProject(page);
  await page.goto('/');
  const card = page.locator('.client-sec .card').first();
  const client = card.getByRole('combobox', { name: /^Client for / });
  const platform = card.getByRole('combobox', { name: /^Platform for / });
  const a = (await client.boundingBox())!;
  const b = (await platform.boundingBox())!;
  expect(Math.round(a.x)).toBe(Math.round(b.x));
  expect(Math.round(a.width)).toBe(Math.round(b.width));
  expect(Math.round(a.height)).toBe(32);
  const look = await client.evaluate((e) => {
    const c = getComputedStyle(e);
    return { app: c.appearance, align: c.alignItems };
  });
  if (look.app === 'base-select') expect(look.align).toBe('center');
});
