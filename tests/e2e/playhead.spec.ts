import { expect, test } from '@playwright/test';
import { addAt, newProject } from './helpers';

test('the playhead follows the banner timeline, not component transitions', async ({ page }) => {
  await newProject(page);
  await addAt(page, 'Add text', 20, 20);
  await page.getByLabel('Entrance', { exact: true }).selectOption('fade');
  await page.getByRole('button', { name: 'Preview / Interact', exact: true }).click();
  const iframe = page.locator('.preview-frame');
  await expect(iframe).toBeVisible();
  const frame = (await (await iframe.elementHandle())!.contentFrame())!;
  const timeline = () => frame.evaluate(() => document.getAnimations()
    .filter((a) => ((a as unknown as { animationName?: string }).animationName ?? '').startsWith('bk-'))
    .map((a) => Number(a.currentTime)));
  await expect.poll(async () => (await timeline()).length).toBeGreaterThan(0);

  // Seek the banner to 1 s (this pauses it there).
  await frame.evaluate(() => new Promise<void>((res) => {
    window.postMessage({ type: 'bannr:anim', action: 'seek', ms: 1000 }, '*');
    setTimeout(res, 150);
  }));
  expect(await timeline()).toContain(1000);

  // From now on, record every time the preview reports to the editor.
  await page.evaluate(() => {
    const w = window as unknown as { __times: number[] };
    w.__times = [];
    window.addEventListener('message', (e) => {
      const d = e.data as { type?: string; ms?: number } | null;
      if (d && d.type === 'bannr:time' && typeof d.ms === 'number') w.__times.push(d.ms);
    });
  });
  // Start a 2 s CSS transition, like a carousel slide change.
  const started = await frame.evaluate(() => {
    const d = document.createElement('div');
    d.style.cssText = 'position:absolute;width:1px;height:1px;opacity:1;transition:opacity 2s linear';
    document.body.appendChild(d);
    void getComputedStyle(d).opacity;
    d.style.opacity = '0';
    return document.getAnimations().some((a) => a.constructor.name === 'CSSTransition');
  });
  expect(started).toBe(true);
  await page.waitForTimeout(700);

  const times = await page.evaluate(() => (window as unknown as { __times: number[] }).__times);
  expect(times.filter((t) => t < 950)).toEqual([]);
});
