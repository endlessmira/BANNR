import { expect, test, type Page } from '@playwright/test';
import { newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

/** A noisy PNG with transparent pixels (hard to compress). */
async function cutout(page: Page): Promise<Buffer> {
  const b64 = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 300; c.height = 300;
    const x = c.getContext('2d')!;
    const img = x.createImageData(300, 300);
    for (let i = 0; i < img.data.length; i += 4) {
      img.data[i] = Math.random() * 255;
      img.data[i + 1] = Math.random() * 255;
      img.data[i + 2] = Math.random() * 255;
      img.data[i + 3] = i % 8 === 0 ? 0 : 255;
    }
    x.putImageData(img, 0, 0);
    return c.toDataURL('image/png').split(',')[1]!;
  });
  return Buffer.from(b64, 'base64');
}

test('slot upload: a transparent PNG can get 256 colours; the image lands in the slot', async ({ page }) => {
  test.setTimeout(60_000);
  await newProject(page);
  await page.evaluate(() => localStorage.setItem('bannr:imageOptions',
    JSON.stringify({ ask: true, preset: 'original', jpg: true, png8: false, maxSide: 1920, quality: 82 })));
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Carousel', exact: true }).click();
  const slot = page.locator('.slot').filter({ has: page.locator('.slot-head', { hasText: 'Slides' }) });
  await slot.locator('input[type="file"]').first().setInputFiles({ name: 'product.png', mimeType: 'image/png', buffer: await cutout(page) });

  const dialog = page.getByRole('dialog', { name: 'Add image', exact: true });
  await expect(dialog).toContainText('Has transparency');
  await expect.poll(() => dialog.locator('.bn-img-file img').evaluate((e) => (e as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(dialog.locator('[data-est="original"]')).toContainText('no change', { timeout: 20_000 });

  await dialog.getByRole('checkbox', { name: /^Reduce colours/ }).check();
  await expect(dialog.locator('[data-est="original"]')).toHaveAttribute('data-changed', 'true', { timeout: 20_000 });
  await dialog.getByRole('button', { name: 'Add image', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(slot.locator('.slot-pill')).toHaveCount(1);
  await expect(page.locator('.notice', { hasText: 'compressed' }).first()).toBeVisible();
});
