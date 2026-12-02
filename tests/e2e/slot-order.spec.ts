import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

test('carousel: Slides slot without backgrounds; slide images can be reordered', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Carousel', exact: true }).click();
  await expect(page.locator('.slot-head', { hasText: 'Slides' })).toHaveCount(1);
  await expect(page.locator('.slot-head', { hasText: 'Backgrounds' })).toHaveCount(0);

  // Two different images, dropped onto the Slides slot
  const dt = await page.evaluateHandle(async () => {
    const make = (c: string, n: string) => new Promise<File>((res) => {
      const cv = document.createElement('canvas');
      cv.width = 4; cv.height = 4;
      const x = cv.getContext('2d')!;
      x.fillStyle = c; x.fillRect(0, 0, 4, 4);
      cv.toBlob((b) => res(new File([b!], n, { type: 'image/png' })), 'image/png');
    });
    const d = new DataTransfer();
    d.items.add(await make('#ff0000', 'red.png'));
    d.items.add(await make('#0000ff', 'blue.png'));
    return d;
  });
  const slot = page.locator('.slot').filter({ has: page.locator('.slot-head', { hasText: 'Slides' }) });
  await slot.dispatchEvent('dragover', { dataTransfer: dt });
  await slot.dispatchEvent('drop', { dataTransfer: dt });
  const rows = slot.locator('.asset-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText('red');
  await expect(rows.nth(1)).toContainText('blue');

  await page.getByRole('button', { name: 'Move Slides 2 up', exact: true }).click();
  await expect(rows.nth(0)).toContainText('blue');
  await expect(rows.nth(1)).toContainText('red');
  await expect(page.getByRole('button', { name: 'Move Slides 1 up', exact: true })).toBeDisabled();
});
