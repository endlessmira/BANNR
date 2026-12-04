import { expect, test } from '@playwright/test';
import { addAt, field, newProject } from './helpers';

test('Layout: Opacity has extra space above it', async ({ page }) => {
  await newProject(page);
  await addAt(page, 'Add shape', 20, 20);
  const opacity = page.locator('[data-title="Layout"] .pf', { has: field(page, 'Opacity') });
  await expect(opacity).toHaveCSS('margin-top', '8px');
  const rot = (await field(page, 'Rotation').boundingBox())!;
  const op = (await field(page, 'Opacity').boundingBox())!;
  expect(op.y - (rot.y + rot.height)).toBeGreaterThanOrEqual(18);
});
