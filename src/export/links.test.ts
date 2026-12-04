import { describe, expect, it } from 'vitest';
import { createComponent, createProject, createSize } from '@/model/factories';
import type { ComponentElement, PlatformId } from '@/model/types';
import { renderBanner } from '@/renderer';
import { linkChecks } from '@/validation/links';
import { ADAPTERS } from './adapters/registry';
import { collectLinks } from './links';

const img = (assetId: string, url?: string) => ({ kind: 'image' as const, assetId, ...(url ? { url } : {}) });
function carousel(urls: Array<string | undefined>): ComponentElement {
  const el = createComponent({ componentType: 'carousel', width: 300, height: 250 }) as ComponentElement;
  el.slots = { items: urls.map((u, i) => img(`a${i}`, u)) };
  return el;
}
function setup(platform: PlatformId, els: ComponentElement[]) {
  const size = createSize(300, 250, { elements: els });
  const project = createProject('S', { platform, sizes: [size], landingUrl: 'https://main.example/' });
  return { size, project, a: ADAPTERS[platform] };
}

describe('numbered click tags', () => {
  const el = carousel(['https://one.example/', undefined, 'https://three.example/']);

  it('numbers items by position (slide 1 = clickTag1); a taken number moves to the next free one', () => {
    const { size } = setup('cm360', [el]);
    expect(collectLinks(size).map((l) => [l.n, l.url, l.label])).toEqual([
      [1, 'https://one.example/', 'Carousel · Slide 1'], [3, 'https://three.example/', 'Carousel · Slide 3'],
    ]);
    const two = setup('cm360', [carousel(['https://x.example/', undefined]), carousel(['https://y.example/', undefined])]);
    expect(collectLinks(two.size).map((l) => l.n)).toEqual([1, 2]);
  });

  it('CM360: declares clickTag1 / clickTag3 in the head; a tap opens the item tag', () => {
    const { size, project, a } = setup('cm360', [el]);
    const head = a.injectHead(size, project);
    expect(head).toContain('var clickTag = "https://main.example/";');
    expect(head).toContain('var clickTag1 = "https://one.example/";');
    expect(head).toContain('var clickTag3 = "https://three.example/";');
    const click = a.injectClickScript(project, size);
    expect(click).toContain("bannr.exit = function(n){ window.open(bannrTag(n), '_blank'); };");
    expect(click).toContain(`bannr.links = {"${el.id}":{"0":1,"2":3}};`);
    expect(click).not.toContain('one.example');
  });

  it('a banner without item URLs exports exactly as before', () => {
    const { size, project, a } = setup('cm360', [carousel([undefined, undefined])]);
    expect(a.injectHead(size, project)).not.toContain('clickTag1');
    expect(a.injectClickScript(project, size)).toBe(
      "<script type=\"text/javascript\">bannr.exit = function(){ window.open(window.clickTag, '_blank'); };<\/script>",
    );
  });

  it('Adform: clickTAG1 in manifest.json and read with dhtml.getVar', () => {
    const { size, project, a } = setup('adform', [el]);
    const m = JSON.parse(String(a.extraFiles(size, project)['manifest.json'])) as { clicktags: Record<string, string> };
    expect(m.clicktags).toEqual({ clickTAG: 'https://main.example/', clickTAG1: 'https://one.example/', clickTAG3: 'https://three.example/' });
    expect(a.injectClickScript(project, size)).toContain("dhtml.getVar('clickTAG1', \"https://one.example/\")");
  });

  it('Flashtalking: the click tag count includes the main one; clickTag n is click tag n + 1', () => {
    const { size, project, a } = setup('flashtalking', [el]);
    expect(String(a.extraFiles(size, project)['manifest.js'])).toContain('"clickTagCount": 4');
    expect(a.injectClickScript(project, size)).toContain('myFT.clickTag(n ? n + 1 : 1)');
  });

  it('checks: invalid URLs block, every tag is in the code, DV360 warns', () => {
    const run = (platform: PlatformId, e: ComponentElement) => {
      const { size, project, a } = setup(platform, [e]);
      const text = `<html><head>${a.injectHead(size, project)}</head><body>${a.injectClickScript(project, size)}</body></html>`;
      return linkChecks(size, a, { entries: [{ path: 'index.html', bytes: text.length, text }], totalBytes: text.length });
    };
    const ok = run('cm360', el);
    expect(ok.filter((r) => r.level !== 'pass')).toEqual([]);
    expect(ok.find((r) => r.ruleId === 'link-tags')?.message).toContain('clickTag1 → Carousel · Slide 1');
    expect(run('cm360', carousel(['nope', undefined])).some((r) => r.ruleId === 'link-url' && r.level === 'error')).toBe(true);
    expect(run('dv360', el).some((r) => r.ruleId === 'link-dv360')).toBe(true);
  });

  it('the banner marks linked items for the runtime', () => {
    const { size, project } = setup('cm360', [el]);
    const out = renderBanner(project, size.id, { resolveAsset: (id) => `images/${id}.png` });
    expect(out.html).toContain(`data-el="${el.id}"`);
    expect(out.html).toContain('data-link="0"');
  });
});
