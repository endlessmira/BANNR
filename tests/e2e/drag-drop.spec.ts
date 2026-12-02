import { type Page, expect, test } from '@playwright/test';
import { field, newProject } from './helpers';

const PNG_1PX = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

/** A DataTransfer holding one PNG file, as if dragged from the desktop. */
function fileDrag(page: Page, name: string) {
  return page.evaluateHandle(([b64, n]) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], n, { type: 'image/png' }));
    return dt;
  }, [PNG_1PX, name] as const);
}

test('toolbar: drag Text onto the banner; it lands where it was dropped', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add text', { exact: true }).dragTo(page.locator('.canvas'), { targetPosition: { x: 2, y: 2 } });
  await expect(page.locator('.hitbox[data-name="Text"]')).toHaveCount(1);
  await expect(field(page, 'X')).toHaveValue('0');
  await expect(field(page, 'Y')).toHaveValue('0');
});

test('images can be dropped onto a component slot', async ({ page }) => {
  await newProject(page);
  await page.getByTitle('Add a component', { exact: true }).click();
  await page.locator('.comp-panel').getByRole('button', { name: 'Depth Card', exact: true }).click();
  const slot = page.locator('.slot', { hasText: 'Layers (background first)' });
  const dt = await fileDrag(page, 'dot.png');
  await slot.dispatchEvent('dragover', { dataTransfer: dt });
  await expect(slot).toHaveAttribute('data-drop', 'over');
  await slot.dispatchEvent('drop', { dataTransfer: dt });
  await expect(page.locator('.asset-row').first()).toContainText('dot');
  await expect(page.locator('.anim-warn', { hasText: 'Fill the required slots' })).toHaveCount(0);
});

test('dragging files over the banner shows a drop area', async ({ page }) => {
  await newProject(page);
  const dt = await fileDrag(page, 'dot.png');
  await page.locator('.stage').dispatchEvent('dragover', { dataTransfer: dt });
  const overlay = page.locator('.drop-overlay');
  await expect(overlay).toBeVisible();
  await expect(overlay).toContainText('Drop images');
  await page.evaluate(() => window.dispatchEvent(new Event('dragend')));
  await expect(overlay).toHaveCount(0);
});
