import { expect, test, type Page } from '@playwright/test';
import { newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

async function addComponent(page: Page, name: string) {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name, exact: true }).click();
}
async function dropImages(page: Page, slotTitle: string, count: number) {
  const dt = await page.evaluateHandle(async (n) => {
    const d = new DataTransfer();
    for (let i = 0; i < n; i++) {
      const cv = document.createElement('canvas');
      cv.width = 4; cv.height = 4;
      const x = cv.getContext('2d')!;
      x.fillStyle = `hsl(${i * 90} 80% 50%)`; x.fillRect(0, 0, 4, 4);
      d.items.add(await new Promise<File>((res) => cv.toBlob((b) => res(new File([b!], `img${i}.png`, { type: 'image/png' })), 'image/png')));
    }
    return d;
  }, count);
  const slot = page.locator('.slot').filter({ has: page.locator('.slot-head', { hasText: slotTitle }) });
  await slot.dispatchEvent('dragover', { dataTransfer: dt });
  await slot.dispatchEvent('drop', { dataTransfer: dt });
  await expect(slot.locator('.slot-pill')).toHaveCount(count);
}

test('panorama: an image with its own URL opens it in the preview', async ({ page }) => {
  await addComponent(page, 'Panorama Scroller');
  await dropImages(page, 'Images', 2);
  await page.getByRole('button', { name: /^Link Images/ }).nth(1).click();
  await page.getByRole('textbox', { name: /^Images.* 2 click-through URL$/ }).fill('https://pano-two.example.com/');
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const frame = page.frameLocator('.preview-frame');
  await expect(async () => {
    await frame.locator('.bpn-i[data-link="1"]').click();
    await expect(page.locator('.toast')).toContainText('https://pano-two.example.com/', { timeout: 1000 });
  }).toPass();
});

test('flip: the back opens its own URL; the front still flips', async ({ page }) => {
  await addComponent(page, 'Flip');
  await dropImages(page, 'Back', 1);
  await page.getByRole('button', { name: 'Link Back 1', exact: true }).click();
  await page.getByRole('textbox', { name: 'Back 1 click-through URL', exact: true }).fill('https://flip-back.example.com/');
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const iframe = page.locator('.preview-frame');
  await expect(iframe).toBeVisible();
  const box = (await iframe.boundingBox())!;
  const tap = () => page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await tap(); // flips to the back
  await expect(async () => {
    await tap();
    await expect(page.locator('.toast')).toContainText('https://flip-back.example.com/', { timeout: 1500 });
  }).toPass();
});
