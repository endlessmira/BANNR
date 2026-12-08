import { afterEach, describe, expect, it, vi } from 'vitest';
import { createComponent, createProject, createSize, createText } from '@/model/factories';
import type { Size } from '@/model/types';
import { renderFragment } from '@/renderer';
import { PAGE_MOUNT_JS, pagesJs } from '@/renderer/pages';
import { getComponent } from './registry';
import { coerce, defaultProps, schemaIssues } from './settings';

type Factory = (el: unknown, p: unknown) => unknown;

afterEach(() => { vi.useRealTimers(); });

describe('On finish (pages)', () => {
  it('Card Swipe, Scratch, Peel, Lens Reveal and Hover Reveal have On finish (None by default) and call bannr.finish', () => {
    for (const t of ['cardswipe', 'scratch', 'peel', 'zoom', 'hoverreveal']) {
      const d = getComponent(t)!;
      expect(schemaIssues(d)).toEqual([]);
      expect(defaultProps(d)).toMatchObject({ onFinish: 'none', finishPage: '', finishDelay: 1 });
      expect(d.settingsSchema.finishPage).toMatchObject({ type: 'page', when: { key: 'onFinish', is: ['page'] } });
      expect(d.runtime).toContain('bannr.finish(p)');
    }
    expect(coerce({ type: 'page', label: 'x', default: '' }, 'pg_1')).toBe('pg_1');
    expect(coerce({ type: 'page', label: 'x', default: '' }, 5)).toBe('');
  });

  it('a component on a hidden page starts when the page appears; the banner includes this only with 2+ pages', () => {
    const defs: Record<string, Factory> = {};
    const b: { define: (t: string, f: Factory) => void; pageShown?: (pg: unknown) => void } = { define: (t, f) => { defs[t] = f; } };
    new Function('window', PAGE_MOUNT_JS)({ bannr: b });
    const factory = vi.fn(() => ({ destroy: () => {} }));
    b.define('x', factory);
    const mk = (on: boolean) => ({ hasAttribute: (n: string) => on && n === 'data-on' });
    const shown = mk(true);
    const hidden = mk(false);
    defs.x!({ closest: () => shown }, {});
    expect(factory).toHaveBeenCalledTimes(1);
    defs.x!({ closest: () => hidden }, {});
    expect(factory).toHaveBeenCalledTimes(1);
    b.pageShown?.(hidden);
    expect(factory).toHaveBeenCalledTimes(2);
    b.pageShown?.(hidden);
    expect(factory).toHaveBeenCalledTimes(2);
    defs.x!({}, {});
    expect(factory).toHaveBeenCalledTimes(3);

    const s = createSize(300, 250, {
      elements: [createText({ id: 'a', pageId: 'p1' }), createComponent({ id: 'z', componentType: 'zoom', pageId: 'p2' })],
    });
    s.pages = [{ id: 'p1', name: 'Page 1' }, { id: 'p2', name: 'Page 2' }];
    const js = renderFragment(createProject('P', { platform: 'cm360', sizes: [s] }), s.id, { resolveAsset: (x) => x }).js;
    expect(js).toContain('b.pageShown = function');
    expect(js.indexOf('b.pageShown = function')).toBeLessThan(js.indexOf("bannr.define('zoom'"));
    expect(js.indexOf('bannr.finish = function')).toBeGreaterThan(js.indexOf("bannr.define('zoom'"));
    const one = createSize(300, 250, { elements: [createComponent({ componentType: 'zoom' })] });
    expect(renderFragment(createProject('Q', { platform: 'cm360', sizes: [one] }), one.id, { resolveAsset: (x) => x }).js)
      .not.toContain('pageShown');
  });

  it('bannr.finish switches to the chosen page (or the next) after the wait; None does nothing', () => {
    vi.useFakeTimers();
    const s: Size = createSize(300, 250, {
      elements: [createText({ id: 'a', pageId: 'p1' }), createText({ id: 'b', pageId: 'p2' }), createText({ id: 'c', pageId: 'p3' })],
    });
    s.pages = [{ id: 'p1', name: 'Page 1' }, { id: 'p2', name: 'Page 2' }, { id: 'p3', name: 'Page 3' }];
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
    const clock = { getAnimations: () => [{ currentTime: 0 }] };
    const root = { querySelectorAll: () => pages, querySelector: () => clock };
    const bannr: { track: ReturnType<typeof vi.fn>; finish?: (p: object) => void } = { track: vi.fn() };
    const win = { bannr, requestAnimationFrame: () => 1, matchMedia: () => ({ matches: false }) };
    new Function('window', 'document', js)(win, { getElementById: () => root });
    const on = () => pages.findIndex((p) => p.a.has('data-on'));
    bannr.finish?.({ onFinish: 'none', finishPage: 'p3', finishDelay: 0 });
    vi.runAllTimers();
    expect(on()).toBe(0);
    bannr.finish?.({ onFinish: 'page', finishPage: 'p3', finishDelay: 1 });
    vi.advanceTimersByTime(999);
    expect(on()).toBe(0);
    vi.advanceTimersByTime(1);
    expect(on()).toBe(2);
    bannr.finish?.({ onFinish: 'page', finishPage: '', finishDelay: 0 });
    vi.runAllTimers();
    expect(on()).toBe(0);
    bannr.finish?.({ onFinish: 'page', finishPage: 'gone', finishDelay: 0 });
    vi.runAllTimers();
    expect(on()).toBe(1);
  });
});
