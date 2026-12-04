import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createComponent, createProject, createSize } from '@/model/factories';
import { renderBanner } from '@/renderer';
import { collectFontFamilies } from '@/renderer/fonts';
import { MOUNT_JS, RUNTIME_JS } from '@/runtime/runtime';
import { componentChecks } from '@/validation/components';
import { listComponents } from '../registry';
import { defaultProps, resolveProps, schemaIssues } from '../settings';
import type { ResolvedItem, ResolvedProps } from '../types';
import { carouselset, layerBox, upgradeSetProps } from './index';

const ctx = { id: 'x', sel: '#x', width: 300, height: 250 };
const count = (html: string, s: string) => html.split(s).length - 1;
const slidesOf = (p: ResolvedProps) => p.slides as ResolvedItem[];
const layersOf = (p: ResolvedProps) => p.layers as ResolvedItem[];
const contentOf = (s: ResolvedItem) => s.content as ResolvedItem[];
/** Stored props, as resolveProps reads them. */
type Raw = Parameters<typeof resolveProps>[1];

describe('carousel set settings', () => {
  it('is registered with a valid schema: one image layer across three slides', () => {
    expect(listComponents().map((d) => d.type)).toContain('carouselset');
    expect(schemaIssues(carouselset)).toEqual([]);
    const p = defaultProps(carouselset);
    expect(layersOf(p)).toHaveLength(1);
    expect(layersOf(p)[0]).toMatchObject({ kind: 'image', place: 'center', effect: 'zoom' });
    expect(slidesOf(p)).toHaveLength(3);
    for (const s of slidesOf(p)) expect(contentOf(s)).toHaveLength(1);
  });

  it('a new layer appears on every slide; limits stay 2–6 slides and 1–4 layers', () => {
    const p = resolveProps(carouselset, { layers: [{ kind: 'image' }, { kind: 'text' }] });
    for (const s of slidesOf(p)) expect(contentOf(s).map((c) => c.kind)).toEqual(['image', 'text']);
    const many = resolveProps(carouselset, {
      layers: Array.from({ length: 7 }, () => ({ kind: 'text' })), slides: Array.from({ length: 9 }, () => ({})),
    });
    expect(layersOf(many)).toHaveLength(4);
    expect(slidesOf(many)).toHaveLength(6);
    expect(contentOf(slidesOf(many)[5]!)).toHaveLength(4);
    expect(slidesOf(resolveProps(carouselset, { slides: [] }))).toHaveLength(2);
  });

  it("keeps each slide's content with its layer when layers are removed or moved", () => {
    const l1 = { lid: 'L1', kind: 'image' };
    const l2 = { lid: 'L2', kind: 'text' };
    const slides = [
      { content: [{ lid: 'L1', image: 'a' }, { lid: 'L2', text: 'one' }] },
      { content: [{ lid: 'L1', image: 'b' }, { lid: 'L2', text: 'two' }] },
    ];
    const removed = resolveProps(carouselset, { layers: [l2], slides } as unknown as Raw);
    expect(slidesOf(removed).map((s) => contentOf(s).map((c) => c.text))).toEqual([['one'], ['two']]);
    const moved = resolveProps(carouselset, { layers: [l2, l1], slides } as unknown as Raw);
    expect(contentOf(slidesOf(moved)[1]!).map((c) => c.image || c.text)).toEqual(['two', 'b']);
  });

  it('converts v1 sets: layer settings from slide 1, each slide keeps its own content', () => {
    const v1 = {
      slides: [
        { layers: [{ kind: 'image', image: 'a', effect: 'flip' }, { kind: 'text', text: 'Hi', effect: 'fade' }] },
        { layers: [{ kind: 'image', image: 'b', effect: 'zoom' }, { kind: 'text', text: 'Yo' }] },
      ],
    };
    const up = upgradeSetProps(v1);
    expect(upgradeSetProps(up)).toEqual(up); // safe to run again
    const p = resolveProps(carouselset, v1 as unknown as Raw);
    expect(layersOf(p).map((l) => l.effect)).toEqual(['flip', 'fade']);
    expect(slidesOf(p).map((s) => contentOf(s).map((c) => c.image || c.text))).toEqual([['a', 'Hi'], ['b', 'Yo']]);
  });

  it('places layers from the quick positions', () => {
    expect(layerBox({ place: 'fill' })).toEqual([0, 0, 100, 100]);
    expect(layerBox({ place: 'center', w: 50, h: 20 })).toEqual([25, 40, 50, 20]);
    expect(layerBox({ place: 'bottom', w: 50, h: 20 })).toEqual([25, 75, 50, 20]);
    expect(layerBox({ place: 'right', w: 50, h: 20 })).toEqual([45, 40, 50, 20]);
    expect(layerBox({ place: 'custom', x: 10, y: 5, w: 50, h: 20 })).toEqual([10, 5, 50, 20]);
  });
});

describe('carousel set render', () => {
  it('renders one track per layer with a cell per slide; the chosen slide in the editor, slide 1 in the backup', () => {
    const p = resolveProps(carouselset, { layers: [{ kind: 'image' }, { kind: 'text' }] });
    const html = carouselset.render(p, {}, ctx).html;
    expect(count(html, 'class="bcs-l"')).toBe(2);
    expect(count(html, 'class="bcs-c')).toBe(6);
    expect(count(html, 'class="bcs-c bcs-on"')).toBe(2);
    expect(count(html, 'data-i="')).toBe(3);
    expect(html).toContain('class="bcs-c bcs-on" data-s="0"');
    expect(carouselset.render(resolveProps(carouselset, { editSlide: 2 }), {}, ctx).html).toContain('class="bcs-c bcs-on" data-s="1"');
    const backup = carouselset.backupState(resolveProps(carouselset, { editSlide: 3 }), {}, ctx).html;
    expect(backup).toContain('class="bcs bcs-still"');
    expect(backup).toContain('class="bcs-c bcs-on" data-s="0"');
  });

  it('uses uploaded images (counted as used assets) and embeds text-layer fonts', () => {
    const el = createComponent({
      componentType: 'carouselset', width: 300, height: 250,
      props: {
        layers: [{ kind: 'image' }, { kind: 'text', fontFamily: 'Brand' }],
        slides: [{ content: [{ image: 'a1' }, { text: 'Hello' }] }, { content: [] }],
      },
    });
    const size = createSize(300, 250, { elements: [el] });
    const out = renderBanner(createProject('S', { platform: 'cm360', sizes: [size] }), size.id, { resolveAsset: (id) => `images/${id}.png` });
    expect(out.usedAssetIds).toContain('a1');
    expect(out.html).toContain('src="images/a1.png"');
    expect(out.html).toContain('<span>Hello</span>');
    expect(collectFontFamilies([el]).has('Brand')).toBe(true);
  });

  it('blocks export while an image layer has no image on a slide', () => {
    const empty = componentChecks(createSize(300, 250, { elements: [createComponent({ componentType: 'carouselset', width: 300, height: 250 })] }));
    expect(empty.filter((r) => r.ruleId === 'carouselset-image')).toHaveLength(3);
    const slides = [0, 1, 2].map((i) => ({ content: [{ image: `a${i}` }] }));
    const ok = componentChecks(createSize(300, 250, {
      elements: [createComponent({ componentType: 'carouselset', width: 300, height: 250, props: { slides } })],
    }));
    expect(ok.filter((r) => r.level === 'error')).toEqual([]);
  });
});

// ── Runtime against a minimal fake window/document ──
type Fn = (...a: unknown[]) => unknown;
function cls() {
  const set = new Set<string>();
  return { set, add: (c: string) => { set.add(c); }, remove: (c: string) => { set.delete(c); } };
}
function setup() {
  // Two layers × three slides.
  const cells = [0, 1].flatMap(() => [0, 1, 2].map((s) => ({
    s, classList: cls(), getAttribute: (k: string) => (k === 'data-s' ? String(s) : null),
  })));
  const dots = Array.from({ length: 3 }, () => ({ classList: cls() }));
  const root = {
    offsetWidth: 300,
    getAttribute: (k: string) => (k === 'data-n' ? '3' : null),
    querySelectorAll: (q: string) => (q === '.bcs-c' ? cells : q === '.bcs-dot' ? dots : []),
    classList: cls(),
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  const props = resolveProps(carouselset, { autoAdvance: false, hint: false });
  const ls: Record<string, Fn[]> = {};
  const el = {
    style: {} as Record<string, string>,
    offsetWidth: 300,
    getAttribute: (k: string) => (k === 'data-component' ? 'carouselset' : k === 'data-props' ? JSON.stringify(props) : null),
    querySelector: (s: string) => (s === '.bcs' ? root : null),
    addEventListener: (t: string, f: Fn) => { (ls[t] ??= []).push(f); },
    removeEventListener: () => {},
    setPointerCapture: () => {},
    fire: (t: string, e: object) => { for (const f of ls[t] ?? []) f(e); },
  };
  const bannr = { exit: vi.fn(), track: vi.fn() };
  const win = { bannr, matchMedia: () => ({ matches: false }), requestAnimationFrame: () => 0, cancelAnimationFrame: () => {}, addEventListener: () => {} };
  const doc = { hidden: false, readyState: 'complete', addEventListener: () => {}, querySelectorAll: () => [el] };
  (new Function('window', 'document', 'bannr', [RUNTIME_JS, carouselset.runtime, MOUNT_JS].join('\n')) as Fn)(win, doc, bannr);
  vi.runAllTimers();
  const all = (s: number, c: string) => cells.filter((x) => x.s === s).every((x) => x.classList.set.has(c));
  return { el, on: (s: number) => all(s, 'bcs-on'), out: (s: number) => all(s, 'bcs-out'), anim: () => root.classList.set.has('bcs-anim'), bannr };
}
const ev = (x: number, target: unknown) => ({ pointerId: 1, clientX: x, clientY: 0, target, cancelable: true, preventDefault: () => {} });
const plain = { closest: () => null };
const nextBtn = { closest: () => ({ getAttribute: (k: string) => (k === 'data-nav' ? 'next' : null) }) };

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(0); });
afterEach(() => { vi.useRealTimers(); });

describe('carousel set runtime', () => {
  it('starts at slide 1; a swipe moves every layer on together and plays the old content out', () => {
    const { el, on, out, anim, bannr } = setup();
    expect(el.style.touchAction).toBe('pan-y');
    expect(on(0)).toBe(true);
    expect(anim()).toBe(false); // the first slide does not animate in
    el.fire('pointerdown', ev(200, plain)); el.fire('pointermove', ev(0, plain)); el.fire('pointerup', ev(0, plain));
    expect(on(1)).toBe(true);
    expect(out(0)).toBe(true);
    expect(anim()).toBe(true);
    expect(on(0)).toBe(false);
    expect(bannr.track).toHaveBeenCalledWith('slide_change');
    expect(bannr.exit).not.toHaveBeenCalled();
  });

  it('arrows change slides, completion is reported once all are seen, a tap elsewhere exits', () => {
    const { el, on, bannr } = setup();
    el.fire('pointerdown', ev(10, nextBtn)); el.fire('pointerup', ev(10, nextBtn));
    el.fire('pointerdown', ev(10, nextBtn)); el.fire('pointerup', ev(10, nextBtn));
    expect(on(2)).toBe(true);
    expect(bannr.track).toHaveBeenCalledWith('carousel_complete');
    expect(bannr.exit).not.toHaveBeenCalled();
    el.fire('pointerdown', ev(10, plain)); el.fire('pointerup', ev(10, plain));
    expect(bannr.exit).toHaveBeenCalledTimes(1);
  });
});
