import { expect, test } from '@playwright/test';
import { newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

test('carousel: a slide with its own URL opens it in the preview', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Carousel', exact: true }).click();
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
  await expect(slot.locator('.slot-pill')).toHaveCount(2);
  await page.getByRole('button', { name: 'Link Slides 1', exact: true }).click();
  await page.getByRole('textbox', { name: 'Slides 1 click-through URL', exact: true }).fill('https://slide-one.example.com/');
  await page.getByLabel('Auto-advance', { exact: true }).uncheck();

  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const frame = page.frameLocator('.preview-frame');
  await expect(async () => {
    await frame.locator('.bcc-c[data-link="0"]').click();
    await expect(page.locator('.toast')).toContainText('https://slide-one.example.com/', { timeout: 1000 });
  }).toPass();
});

test('carousel set: a slide with its own URL opens it in the preview', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Carousel Set', exact: true }).click();
  await page.getByLabel('Auto-advance', { exact: true }).uncheck();
  await page.getByRole('textbox', { name: 'Slide 1 click-through URL', exact: true }).fill('https://set-one.example.com/');
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const frame = page.frameLocator('.preview-frame');
  await expect(async () => {
    await frame.locator('.bcs-l[data-l="0"] .bcs-c[data-s="0"]').click();
    await expect(page.locator('.toast')).toContainText('https://set-one.example.com/', { timeout: 1000 });
  }).toPass();
});
