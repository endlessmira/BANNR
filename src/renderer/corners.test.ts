import { describe, expect, it } from 'vitest';
import { createComponent, createProject, createSize } from '@/model/factories';
import { renderBanner } from '@/renderer';

describe('rounded corners on components', () => {
  it('rounds the whole layer and every image inside it; nothing by default', () => {
    const el = createComponent({ componentType: 'counter', width: 240, height: 80 });
    const plain = createProject('P', { platform: 'cm360', sizes: [createSize(300, 250, { elements: [el] })] });
    const p0 = renderBanner(plain, plain.sizes[0]!.id, { resolveAsset: (id) => id });
    expect(p0.css).not.toMatch(/ img\{border-radius/);

    el.corners = { radius: 12, images: 8 };
    const p = createProject('C', { platform: 'cm360', sizes: [createSize(300, 250, { elements: [el] })] });
    const out = renderBanner(p, p.sizes[0]!.id, { resolveAsset: (id) => id });
    expect(out.css).toMatch(/border-radius:12px/);
    expect(out.css).toMatch(/ img\{border-radius:8px!important\}/);
  });
});
