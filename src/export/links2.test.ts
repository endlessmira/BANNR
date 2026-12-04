import { describe, expect, it } from 'vitest';
import { createComponent, createProject, createSize } from '@/model/factories';
import type { ComponentElement, SlotValue } from '@/model/types';
import { renderBanner } from '@/renderer';
import { collectLinks } from './links';

const img = (assetId: string, url?: string): SlotValue => ({ kind: 'image', assetId, ...(url ? { url } : {}) });
function comp(type: string, slots: Record<string, SlotValue[]>): ComponentElement {
  const el = createComponent({ componentType: type, width: 300, height: 250 }) as ComponentElement;
  el.slots = slots;
  return el;
}
function build(el: ComponentElement) {
  const size = createSize(300, 250, { elements: [el] });
  const project = createProject('S', { platform: 'cm360', sizes: [size], landingUrl: 'https://main.example/' });
  const html = renderBanner(project, size.id, { resolveAsset: (id) => `images/${id}.png` }).html;
  return { links: collectLinks(size).map((l) => [l.n, l.label]), html };
}

describe('numbered click tags: Orbit, Cube, Panorama, Flip', () => {
  it('Orbit: each product', () => {
    const r = build(comp('orbit', { items: [img('a'), img('b'), img('c', 'https://three.example/')] }));
    expect(r.links).toEqual([[3, 'Orbit Carousel · Product 3']]);
    expect(r.html).toContain('data-link="2"');
  });
  it('Cube: each side', () => {
    const r = build(comp('cube', { faces: [img('a'), img('b', 'https://two.example/'), img('c'), img('d')] }));
    expect(r.links).toEqual([[2, 'Cube · Side 2']]);
    expect(r.html).toContain('data-link="1"');
  });
  it('Panorama: each image; one wide image is image 1', () => {
    const many = build(comp('panorama', { images: [img('a', 'https://one.example/'), img('b')] }));
    expect(many.links).toEqual([[1, 'Panorama Scroller · Image 1']]);
    expect(many.html).toContain('data-link="0"');
    const wide = build(comp('panorama', { images: [img('a', 'https://wide.example/')] }));
    expect(wide.html).toContain('class="bpn-wide" data-link="0"');
  });
  it('Flip: the back is side 2', () => {
    const r = build(comp('flip', { front: [img('f')], back: [img('b', 'https://back.example/')] }));
    expect(r.links).toEqual([[2, 'Flip · Side 2']]);
    expect(r.html).toContain('class="bcf-s bcf-b" data-link="1"');
  });
});
