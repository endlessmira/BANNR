import { expect, test } from '@playwright/test';
import { TOKENS } from '../../src/styles/tokens';

test.describe('design system', () => {
  test('CSS tokens are loaded and match src/styles/tokens.ts', async ({ page }) => {
    await page.goto('/');
    const names = Object.keys(TOKENS);
    const values = await page.evaluate((keys) => {
      const cs = getComputedStyle(document.documentElement);
      return keys.map((k) => cs.getPropertyValue('--' + k).trim().toLowerCase());
    }, names);
    expect(values).toEqual(Object.values(TOKENS));
  });

  test('header uses the panel surface', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('banner').first()).toHaveCSS('background-color', 'rgb(27, 27, 31)');
  });

  test('primary action is amber on shell at standard height', async ({ page }) => {
    await page.goto('/');
    const btn = page.getByRole('button', { name: /new project/i }).first();
    await expect(btn).toBeVisible();
    await expect(btn).toHaveCSS('background-color', 'rgb(242, 169, 2)');
    await expect(btn).toHaveCSS('color', 'rgb(17, 17, 19)');
    const box = await btn.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(36);
  });

  test('keyboard focus shows the blue focus ring', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: /new project/i }).first()).toBeVisible();
    await page.keyboard.press('Tab');
    const ring = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el);
      return { style: cs.outlineStyle, color: cs.outlineColor };
    });
    expect(ring).toEqual({ style: 'solid', color: 'rgb(169, 203, 255)' });
  });
});
