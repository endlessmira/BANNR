import { type Page, expect, test } from '@playwright/test';
import { newProject } from './helpers';

test.use({ viewport: { width: 1920, height: 1080 } });

async function addHoverReveal(page: Page): Promise<void> {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Hover Reveal', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'End animation', exact: true })).toBeVisible();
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

test('hover reveal: no end screen settings; end animation and its timing; one card back image across all cards', async ({ page }) => {
  await addHoverReveal(page);
  for (const n of ['End screen title', 'End screen button']) {
    await expect(page.getByRole('textbox', { name: n, exact: true })).toHaveCount(0);
  }
  const anim = page.getByRole('combobox', { name: 'End animation', exact: true });
  await expect(anim).toHaveValue('fade');
  await expect(page.getByRole('spinbutton', { name: 'Wait after the last reveal', exact: true })).toHaveValue('1.2');
  await expect(page.getByRole('spinbutton', { name: 'End animation duration', exact: true })).toHaveValue('0.6');
  await anim.selectOption('none');
  await expect(page.getByRole('spinbutton', { name: 'Wait after the last reveal', exact: true })).toHaveCount(0);
  await anim.selectOption('left');
  await expect(page.getByRole('combobox', { name: 'Card back image layout', exact: true })).toHaveValue('spread');

  await expect(page.locator('.canvas-render .bhr-ci')).toHaveCount(0);
  await dropImages(page, 'Card back image', 1);
  await expect(page.locator('.canvas-render .bhr-ci')).toHaveCount(4);
});

test('hover reveal: Slide out to the left moves the component away after the last reveal', async ({ page }) => {
  await addHoverReveal(page);
  await page.getByRole('combobox', { name: 'End animation', exact: true }).selectOption('left');
  await page.getByRole('spinbutton', { name: 'Wait after the last reveal', exact: true }).fill('0');
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const frame = page.frameLocator('.preview-frame');
  await expect(frame.locator('.el-component')).toHaveCSS('touch-action', 'pan-y');
  const tiles = frame.locator('.bhr-t');
  for (let i = 0; i < 4; i++) await tiles.nth(i).hover();
  const root = frame.locator('.bhr');
  await expect(root).toHaveAttribute('data-end', 'left');
  await expect(root).toHaveClass(/bhr-gone/);
  await expect(root).toHaveCSS('transform', /matrix\(1, 0, 0, 1, -\d/);
  await expect(page.locator('.events-log')).toContainText('end');
});

test('hover reveal: Card back text is a switch; off hides the text and its settings', async ({ page }) => {
  await addHoverReveal(page);
  await expect(page.locator('[data-cs-switch="coverTextOn"]')).toBeVisible();
  const sw = page.getByLabel('Card back text', { exact: true });
  await expect(sw).toBeChecked();
  await expect(page.getByLabel('Text on the card backs', { exact: true })).toHaveValue('?');
  await expect(page.locator('.canvas-render .bhr-cov span')).toHaveCount(4);
  await sw.uncheck();
  await expect(page.getByLabel('Text on the card backs', { exact: true })).toHaveCount(0);
  await expect(page.locator('.canvas-render .bhr-cov span')).toHaveCount(0);
});

test('hover reveal: Reveal effect Flip turns the card over to show its image', async ({ page }) => {
  await addHoverReveal(page);
  await page.getByRole('combobox', { name: 'Reveal effect', exact: true }).selectOption('flip');
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const frame = page.frameLocator('.preview-frame');
  await expect(frame.locator('.el-component')).toHaveCSS('touch-action', 'pan-y');
  const tile = frame.locator('.bhr-t').first();
  // Turned away (rotateY 180deg) before the reveal.
  await expect(tile.locator('.bhr-img')).toHaveCSS('transform', /^matrix3d\(-1, /);
  await tile.hover();
  await expect(tile).toHaveClass(/bhr-on/);
  // The card back has turned away (rotateY -180deg) and stays opaque, so the flip is a turn, not a fade.
  await expect(tile.locator('.bhr-cov')).toHaveCSS('transform', /^matrix3d\(-1, /);
  await expect(tile.locator('.bhr-cov')).toHaveCSS('opacity', '1');
});
