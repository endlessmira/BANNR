import { type Page, expect, test } from '@playwright/test';
import { newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

async function addSwipe(page: Page): Promise<void> {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Card Swipe', exact: true }).click();
  await expect(page.getByRole('spinbutton', { name: 'Button size', exact: true })).toBeVisible();
}

async function dropImages(page: Page, slotTitle: string, count: number): Promise<void> {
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

test('card swipe: no end screen; button size, shape and an image for a button', async ({ page }) => {
  await addSwipe(page);
  for (const n of ['End screen title', 'End screen button']) {
    await expect(page.getByRole('textbox', { name: n, exact: true })).toHaveCount(0);
  }
  const size = page.getByRole('spinbutton', { name: 'Button size', exact: true });
  await expect(size).toHaveValue('44');
  await size.fill('64');
  await size.blur();
  await expect(page.locator('.canvas-render .bsw-btn').first()).toHaveCSS('width', '64px');
  const shape = page.getByRole('combobox', { name: 'Button shape', exact: true });
  await expect(shape).toHaveValue('circle');
  await shape.selectOption('rounded');
  await expect(page.locator('.canvas-render .bsw-btns')).toHaveAttribute('data-bs', 'rounded');
  await expect(page.getByRole('combobox', { name: 'Buttons after the last card', exact: true })).toHaveValue('fade');

  await dropImages(page, 'Image for the Like button', 1);
  await expect(page.locator('.canvas-render .bsw-yes img')).toHaveCount(1);
  await expect(page.locator('.canvas-render .bsw-no img')).toHaveCount(0);
});

test('card swipe: after the last card the buttons slide down; a tap opens the landing page', async ({ page }) => {
  await addSwipe(page);
  await page.getByRole('combobox', { name: 'Buttons after the last card', exact: true }).selectOption('slide');
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const frame = page.frameLocator('.preview-frame');
  await expect(frame.locator('.el-component')).toHaveCSS('touch-action', 'pan-y');
  const like = frame.locator('.bsw-btn[data-vote="like"]');
  for (let i = 0; i < 4; i++) await like.click();
  await expect(frame.locator('.bsw')).toHaveClass(/bsw-done/);
  await expect(frame.locator('.bsw-btns')).toHaveCSS('transform', /matrix\(1, 0, 0, 1, 0, [1-9]/);
  await expect(page.locator('.events-log')).toContainText('swipe_complete');
  await page.locator('.preview-frame').click();
  await expect(page.locator('.toast')).toContainText('Test click');
});

test('card swipe: Button distance sets how far apart the buttons are; a voted card stays on top as it flies away', async ({ page }) => {
  await addSwipe(page);
  await expect(page.getByRole('slider', { name: 'Button distance', exact: true })).toHaveValue('20');
  const box = page.getByRole('spinbutton', { name: 'Button distance value', exact: true });
  await box.fill('50');
  await box.blur();
  // Centre to centre = 50 % of the component width (the same in any zoom).
  await expect.poll(async () => {
    const comp = (await page.locator('.canvas-render .bsw').boundingBox())!;
    const a = (await page.locator('.canvas-render .bsw-no').boundingBox())!;
    const b = (await page.locator('.canvas-render .bsw-yes').boundingBox())!;
    return Math.abs(((b.x + b.width / 2) - (a.x + a.width / 2)) / comp.width * 100 - 50);
  }).toBeLessThan(2);

  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const frame = page.frameLocator('.preview-frame');
  await expect(frame.locator('.el-component')).toHaveCSS('touch-action', 'pan-y');
  await frame.locator('.bsw-btn[data-vote="like"]').click();
  await expect(frame.locator('.bsw-c[data-c="0"]')).toHaveCSS('z-index', '140');
});
