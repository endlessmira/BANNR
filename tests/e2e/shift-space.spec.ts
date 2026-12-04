import { expect, test } from '@playwright/test';
import { addAt, newProject } from './helpers';

test('Shift+Space pauses the preview and resumes it from where it stopped', async ({ page }) => {
  await newProject(page);
  await addAt(page, 'Add text', 20, 20);
  await page.getByLabel('Entrance', { exact: true }).selectOption('fade');
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const iframe = page.locator('.preview-frame');
  await expect(iframe).toBeVisible();
  const frame = (await (await iframe.elementHandle())!.contentFrame())!;
  const timeline = () => frame.evaluate(() => document.getAnimations()
    .filter((a) => ((a as unknown as { animationName?: string }).animationName ?? '').startsWith('bk-'))
    .map((a) => ({ state: a.playState, t: Number(a.currentTime) })));
  await expect.poll(async () => (await timeline()).length).toBeGreaterThan(0);
  const controls = page.locator('.preview-controls');

  // Pause: the mode stays Preview, the animation stops.
  await page.waitForTimeout(300);
  await page.keyboard.press('Shift+Space');
  await expect(controls.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Preview / Interact', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await timeline())[0]?.state).toBe('paused');
  const at = (await timeline())[0]!.t;
  expect(at).toBeGreaterThan(0);
  await page.waitForTimeout(300);
  expect((await timeline())[0]!.t).toBe(at);

  // Play: it continues from the paused time, not from 0.
  await page.keyboard.press('Shift+Space');
  await expect(controls.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await expect.poll(async () => (await timeline())[0]?.state).toBe('running');
  expect((await timeline())[0]!.t).toBeGreaterThanOrEqual(at);

  // From inside the banner too.
  await iframe.click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('Shift+Space');
  await expect(controls.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Preview / Interact', exact: true })).toHaveAttribute('aria-pressed', 'true');
});
