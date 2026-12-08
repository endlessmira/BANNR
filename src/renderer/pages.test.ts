import { describe, expect, it, vi } from 'vitest';
import { createProject, createShape, createSize, createText } from '@/model/factories';
import { finalPageId, pageSettingsOf, pageTimer } from '@/model/pages';
import type { Size } from '@/model/types';
import { renderFragment } from './index';
import { pagesJs } from './pages';

const three = (): Size => {
  const s = createSize(300, 250, {
    elements: [
      createText({ id: 'a', pageId: 'p1', text: 'FIRSTPAGE' }),
      createText({ id: 'b', pageId: 'p2', text: 'SECONDPAGE' }),
      createShape({ id: 'c', pageId: 'p3' }),
    ],
  });
  s.pages = [{ id: 'p1', name: 'Page 1' }, { id: 'p2', name: 'Page 2' }, { id: 'p3', name: 'Page 3' }];
  return s;
};
const render = (s: Size, backup = false) => {
  const p = createProject('P', { platform: 'cm360', sizes: [s] });
  return renderFragment(p, s.id, backup ? { resolveAsset: (x) => x, componentMode: 'backup' } : { resolveAsset: (x) => x });
};

describe('pages in the banner', () => {
  it('one page renders as before; several pages are wrapped, page 1 shown first, with the page code', () => {
    const f1 = render(createSize(300, 250, { elements: [createText({ text: 'ONLY' })] }));
    expect(f1.bodyHtml).not.toContain('bannr-page');
    expect(f1.js).not.toContain('bannr.page');
    const f = render(three());
    expect(f.bodyHtml.split('class="bannr-page"').length - 1).toBe(3);
    expect(f.bodyHtml).toContain('<div class="bannr-page" data-page="p1" data-on="">');
    expect(f.bodyHtml).toContain('<div class="bannr-page" data-page="p2">');
    expect(f.bodyHtml).toContain('FIRSTPAGE');
    expect(f.bodyHtml).toContain('SECONDPAGE');
    expect(f.bodyHtml).toContain('class="bannr-clock"');
    expect(f.css).toContain('.bannr-page[data-on]{display:block}');
    expect(f.css).toContain('animation:bnp-clock 30s linear');
    expect(f.css).toContain('@keyframes bnp-fi');
    expect(f.js).toContain('bannr.page = function');
    expect(f.js).not.toMatch(/window\.open|location|https?:\/\//);
  });

  it('the backup shows the final page (the last by default, or the chosen one); the preview can start on any page', () => {
    const s = three();
    expect(finalPageId(s)).toBe('p3');
    const b = render(s, true).bodyHtml;
    expect(b).not.toContain('bannr-page');
    expect(b).not.toContain('FIRSTPAGE');
    expect(b).not.toContain('SECONDPAGE');
    s.pageSettings = { finalPage: 'p2' };
    expect(render(s, true).bodyHtml).toContain('SECONDPAGE');
    s.pageSettings = { finalPage: 'gone' };
    expect(finalPageId(s)).toBe('p3');
    s.previewPage = 'p2';
    expect(render(s).bodyHtml).toContain('<div class="bannr-page" data-page="p2" data-on="">');
    expect(pageSettingsOf(s)).toEqual({ transition: 'fade', duration: 0.5 });
    expect(pageTimer(s, 0)).toMatchObject({ on: false, after: 5, next: 'p2', nextIndex: 1 });
    expect(pageTimer(s, 2)).toMatchObject({ next: 'p1', nextIndex: 0 });
  });

  it('runtime: a page timer switches to its next page; bannr.page() by number or id; at the limit the final page stays', () => {
    const s = three();
    s.pages![0]!.timerOn = true;
    s.pages![0]!.after = 2;
    s.pageSettings = { transition: 'none' };
    const js = pagesJs(s, createProject('P', { platform: 'cm360', sizes: [s] }));
    const mk = (on: boolean) => {
      const a = new Set<string>(on ? ['data-on'] : []);
      return {
        a, hasAttribute: (n: string) => a.has(n), setAttribute: (n: string) => { a.add(n); },
        removeAttribute: (n: string) => { a.delete(n); }, classList: { add: () => {}, remove: () => {} },
      };
    };
    const pages = [mk(true), mk(false), mk(false)];
    let t = 0;
    const clock = { getAnimations: () => [{ currentTime: t }] };
    const root = { querySelectorAll: () => pages, querySelector: () => clock };
    const frames: Array<() => void> = [];
    const bannr: { track: ReturnType<typeof vi.fn>; page?: (p: number | string) => void } = { track: vi.fn() };
    const win = { bannr, requestAnimationFrame: (f: () => void) => { frames.push(f); return 1; }, matchMedia: () => ({ matches: false }) };
    new Function('window', 'document', js)(win, { getElementById: () => root });
    const on = () => pages.findIndex((p) => p.a.has('data-on'));
    const tick = (ms: number) => { t = ms; frames.shift()?.(); };
    tick(1999);
    expect(on()).toBe(0);
    tick(2000);
    expect(on()).toBe(1);
    expect(bannr.track).toHaveBeenCalledWith('page_2');
    bannr.page?.(1);
    expect(on()).toBe(0);
    bannr.page?.('p3');
    expect(on()).toBe(2);
    tick(30000);
    expect(on()).toBe(2);
    bannr.page?.(1);
    expect(on()).toBe(2);
  });
});
