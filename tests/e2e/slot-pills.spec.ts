import { expect, test, type Page } from '@playwright/test';
import { newProject } from './helpers';

async function carouselWithTwoSlides(page: Page) {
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
  const pills = slot.locator('.slot-pill');
  await expect(pills).toHaveCount(2);
  await expect(pills.nth(0)).toContainText('red');
  return { slot, pills };
}

test('slot pills: drag a pill to reorder', async ({ page }) => {
  const { slot, pills } = await carouselWithTwoSlides(page);
  // The Slots panel sits below Component settings; the mouse only reaches what is on screen.
  await slot.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await pills.nth(1).hover();
  const grip = (await pills.nth(1).locator('.slot-grip').boundingBox())!;
  const first = (await pills.nth(0).boundingBox())!;
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await expect(pills.nth(1)).toHaveAttribute('data-drag', 'true');
  await page.mouse.move(grip.x + grip.width / 2, first.y + 3, { steps: 8 });
  await expect(pills.nth(0)).toHaveAttribute('data-drop', 'before');
  await page.mouse.up();
  await expect(pills.nth(0)).toContainText('blue');
  await expect(pills.nth(1)).toContainText('red');
  await expect(page.locator('[data-drop="before"], [data-drop="after"]')).toHaveCount(0);
});

test('slot pills: Alt+Arrow moves, Delete removes, and the layer stays', async ({ page }) => {
  const { slot, pills } = await carouselWithTwoSlides(page);
  await pills.nth(0).focus();
  await page.keyboard.press('Alt+ArrowDown');
  await expect(pills.nth(1)).toContainText('red');
  await expect(slot.locator('.slot-live')).toHaveText('red.png moved to position 2 of 2.');
  await expect(pills.nth(1)).toBeFocused();
  await page.keyboard.press('Delete');
  await expect(pills).toHaveCount(1);
  await expect(pills.nth(0)).toContainText('blue');
  await expect(page.locator('.props-title')).toBeVisible();
  await expect(page.locator('.hitbox[data-selected="true"]')).toHaveCount(1);
});

test('slot pills: a clicked pill shows it is selected', async ({ page }) => {
  const { slot, pills } = await carouselWithTwoSlides(page);
  await slot.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await pills.nth(0).locator('.slot-name').click();
  await expect(pills.nth(0)).toBeFocused();
  const look = (i: number) => pills.nth(i).evaluate(async (e) => {
    await Promise.all(e.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => undefined)));
    const num = e.querySelector('.slot-num');
    return { bg: getComputedStyle(e).backgroundColor, num: num ? getComputedStyle(num).backgroundColor : '' };
  });
  expect(await look(0)).toEqual({ bg: 'rgb(59, 46, 23)', num: 'rgb(242, 169, 2)' });
  expect((await look(1)).num).not.toBe('rgb(242, 169, 2)');
});
