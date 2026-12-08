import { expect, test, type Page } from '@playwright/test';
import { newProject } from './helpers';

/** A noisy PNG (hard to compress), optionally with transparent pixels. */
async function png(page: Page, w: number, h: number, transparent: boolean): Promise<Buffer> {
  const b64 = await page.evaluate(([w, h, transparent]) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d')!;
    const img = x.createImageData(w, h);
    for (let i = 0; i < img.data.length; i += 4) {
      img.data[i] = Math.random() * 255;
      img.data[i + 1] = Math.random() * 255;
      img.data[i + 2] = Math.random() * 255;
      img.data[i + 3] = transparent && i % 8 === 0 ? 0 : 255;
    }
    x.putImageData(img, 0, 0);
    return c.toDataURL('image/png').split(',')[1]!;
  }, [w, h, transparent] as const);
  return Buffer.from(b64, 'base64');
}

test('adding an image asks how to compress it; opaque PNGs can become JPG', async ({ page }) => {
  test.setTimeout(60_000);
  await newProject(page);
  await page.evaluate(() => localStorage.setItem('bannr:imageOptions',
    JSON.stringify({ ask: true, preset: 'recommended', jpg: true, maxSide: 1920, quality: 82 })));
  const input = page.locator('.toolbar input[type="file"]');

  await input.setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: await png(page, 1200, 800, false) });
  const dialog = page.getByRole('dialog', { name: 'Add image', exact: true });
  await expect(dialog).toContainText('1200×800 · PNG');
  await expect(dialog).toContainText('No transparency');
  const jpg = dialog.getByRole('checkbox', { name: /^Convert to JPG/ });
  await expect(jpg).toBeEnabled();
  await expect(jpg).toBeChecked();
  await expect(dialog.locator('[data-est="smallest"]')).toContainText('480×320', { timeout: 20_000 });
  await dialog.getByRole('radio', { name: /^Smallest/ }).check();
  await dialog.getByRole('button', { name: 'Add image', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.hitbox')).toHaveCount(1);
  await expect(page.getByText('1200×800 → 480×320').first()).toBeVisible();

  await input.setInputFiles({ name: 'cutout.png', mimeType: 'image/png', buffer: await png(page, 400, 300, true) });
  await expect(dialog).toContainText('Has transparency');
  await expect(dialog.getByRole('checkbox', { name: /^Convert to JPG/ })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.hitbox')).toHaveCount(1);
});
