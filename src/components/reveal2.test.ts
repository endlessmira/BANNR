import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOUNT_JS, RUNTIME_JS } from '@/runtime/runtime';
import { hoverreveal } from './hoverreveal';
import { peel, peelTop } from './peel';
import { listComponents } from './registry';
import { defaultProps, missingSlots, resolveProps, schemaIssues } from './settings';

const ctx = { id: 'x', sel: '#x', width: 300, height: 250 };
const count = (html: string, s: string) => html.split(s).length - 1;

describe('peel render', () => {
  it('is registered, needs both images, and computes the peel shape', () => {
    expect(listComponents().map((d) => d.type)).toEqual(expect.arrayContaining(['peel', 'hoverreveal', 'zoom']));
    expect(schemaIssues(peel)).toEqual([]);
    expect(missingSlots(peel, {})).toEqual(['Sticker (top)', 'Underneath']);
    expect(peelTop('br', 20)).toBe('polygon(0% 0%,100% 0%,100% 80%,80% 100%,0% 100%)');
    expect(peelTop('tl', 20)).toBe('polygon(100% 100%,0% 100%,0% 20%,20% 0%,100% 0%)');
  });

  it('the corner is always curled, with a shaded 3D flap and a cast shadow', () => {
    const out = peel.render(defaultProps(peel), {}, ctx);
    expect([count(out.html, 'data-pt="'), count(out.html, 'data-pu="'), count(out.html, 'data-fl="'), count(out.html, 'data-sh="')])
      .toEqual([1, 1, 1, 1]);
    expect(out.html).toContain('clip-path:polygon(0% 0%,100% 0%,100% 90%,90% 100%,0% 100%)');
    expect(out.html).toContain('data-fl="1" style="width:10%;height:10%"');
    expect(out.css).toContain('linear-gradient(to top left,rgba(0,0,0,0.24) 50%');
    expect(out.css).toContain('linear-gradient(to bottom right,rgba(0,0,0,0.33) 50%');
    expect(peel.render(resolveProps(peel, { corner: 'tl' }), {}, ctx).css).toContain('linear-gradient(to bottom right,rgba(0,0,0,0.24)');
    expect(peel.render(resolveProps(peel, { restCurl: 0 }), {}, ctx).html).toContain('data-fl="1" style="width:0%;height:0%"');
    const under = peel.backupState(resolveProps(peel, { backupShows: 'under' }), {}, ctx).html;
    expect([count(under, 'data-pt="'), count(under, 'data-fl="'), count(under, 'data-pu="')]).toEqual([0, 0, 1]);
  });
});

describe('hover reveal render', () => {
  it('Reveal effect Flip: each card turns over in 3D; the image starts turned away', () => {
    expect(hoverreveal.settingsSchema.revealAnim).toMatchObject({ options: expect.arrayContaining([['flip', 'Flip']]) });
    expect(hoverreveal.render(resolveProps(hoverreveal, { revealAnim: 'flip' }), {}, ctx).html).toContain('data-anim="flip"');
    expect(hoverreveal.styles).toContain('.bhr[data-anim="flip"] .bhr-img{transform:rotateY(180deg)}');
    expect(hoverreveal.styles).toContain('.bhr[data-anim="flip"] .bhr-on .bhr-cov{opacity:1;transform:rotateY(-180deg)}');
  });

  it('Card back text has an on/off switch (on by default); off hides the text on every card', () => {
    expect(defaultProps(hoverreveal).coverTextOn).toBe(true);
    expect(count(hoverreveal.render(defaultProps(hoverreveal), {}, ctx).html, '<span>?</span>')).toBe(4);
    expect(count(hoverreveal.render(resolveProps(hoverreveal, { coverTextOn: false }), {}, ctx).html, '<span>')).toBe(0);
    expect(count(hoverreveal.render(resolveProps(hoverreveal, { coverTextOn: true, coverText: 'Hi' }), {}, ctx).html, '<span>Hi</span>')).toBe(4);
  });

  it('a covered grid with no end screen; one card back image across the cards or on each; backup revealed or covered', () => {
    expect(schemaIssues(hoverreveal)).toEqual([]);
    expect(missingSlots(hoverreveal, { images: [{ kind: 'image', assetId: 'a1' }] })).toEqual(['Images to reveal']);
    const out = hoverreveal.render(defaultProps(hoverreveal), {}, ctx);
    expect([count(out.html, 'data-t="'), count(out.html, 'bhr-end'), count(out.html, 'data-cta="')]).toEqual([4, 0, 0]);
    expect(out.html).toContain('data-end="fade"');
    expect(out.css).toContain('grid-template-columns:repeat(2,1fr);grid-template-rows:repeat(2,1fr)');
    expect(count(out.html, 'bhr-t bhr-on')).toBe(0);
    expect(count(hoverreveal.backupState(defaultProps(hoverreveal), {}, ctx).html, 'bhr-t bhr-on')).toBe(4);
    expect(count(hoverreveal.backupState(resolveProps(hoverreveal, { backupShows: 'end' }), {}, ctx).html, 'bhr-t bhr-on')).toBe(4);
    expect(count(hoverreveal.backupState(resolveProps(hoverreveal, { backupShows: 'covered' }), {}, ctx).html, 'bhr-t bhr-on')).toBe(0);

    const cov = { cover: [{ kind: 'image' as const, assetId: 'c', src: 'images/c.png' }] };
    const spread = hoverreveal.render(defaultProps(hoverreveal), cov, ctx).html;
    expect(count(spread, 'class="bhr-ci"')).toBe(4);
    expect(spread).toContain('left:-6px;top:-6px;width:300px;height:250px');
    expect(spread).toContain('left:-153px;top:-128px;width:300px;height:250px');
    const rep = hoverreveal.render(resolveProps(hoverreveal, { coverLayout: 'repeat' }), cov, ctx).html;
    expect(count(rep, 'class="bhr-ci"')).toBe(4);
    expect(rep).not.toContain('left:-153px');
  });
});

// ── Runtimes against a minimal fake window/document ──
type Fn = (...a: unknown[]) => unknown;
function host(type: string, props: object, query: (s: string) => unknown) {
  const ls: Record<string, Fn[]> = {};
  return {
    style: {} as Record<string, string>,
    offsetWidth: 300,
    offsetHeight: 250,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 300, height: 250 }),
    getAttribute: (k: string) => (k === 'data-component' ? type : k === 'data-props' ? JSON.stringify(props) : null),
    querySelector: query,
    addEventListener: (t: string, f: Fn) => { (ls[t] ??= []).push(f); },
    removeEventListener: () => {},
    setPointerCapture: () => {},
    fire: (t: string, e: object) => { for (const f of ls[t] ?? []) f(e); },
  };
}
function run(el: unknown, runtime: string) {
  const frames: Array<(t: number) => void> = [];
  const bannr = { exit: vi.fn(), track: vi.fn() };
  const win = {
    bannr, matchMedia: () => ({ matches: false }),
    requestAnimationFrame: (f: (t: number) => void) => frames.push(f), cancelAnimationFrame: () => {}, addEventListener: () => {},
  };
  const doc = { hidden: false, readyState: 'complete', addEventListener: () => {}, querySelectorAll: () => [el] };
  (new Function('window', 'document', 'bannr', [RUNTIME_JS, runtime, MOUNT_JS].join('\n')) as Fn)(win, doc, bannr);
  vi.runAllTimers();
  return { bannr, frames };
}
const ev = (x: number, y: number, target: unknown = null, pointerType = 'touch') =>
  ({ pointerId: 1, clientX: x, clientY: y, target, pointerType, cancelable: true, preventDefault: () => {} });
const noop = () => {};

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(0); });
afterEach(() => { vi.useRealTimers(); });

function makePeel(props: object) {
  const top = { style: {} as Record<string, string> };
  const fl = { style: {} as Record<string, string> };
  const sh = { style: {} as Record<string, string> };
  const root = { getAttribute: () => 'br', classList: { add: vi.fn(), remove: noop }, addEventListener: noop, removeEventListener: noop };
  const el = host('peel', resolveProps(peel, { hint: false, ...props }),
    (s) => (s === '.bpl' ? root : s === '.bpl-top' ? top : s === '.bpl-fl' ? fl : s === '.bpl-sh' ? sh : null));
  return { top, fl, sh, root, el, ...run(el, peel.runtime) };
}

describe('peel runtime', () => {
  it('starts curled; a long drag peels the sticker off without exiting; then a tap exits', () => {
    const { top, fl, sh, root, el, bannr } = makePeel({ autoPeek: false });
    expect(el.style.touchAction).toBe('none');
    expect(top.style.clipPath).toBe('polygon(0% 0%,100% 0%,100% 90%,90% 100%,0% 100%)');
    expect([fl.style.width, sh.style.height]).toEqual(['10%', '10%']);

    el.fire('pointerdown', ev(250, 200)); el.fire('pointermove', ev(50, 50)); el.fire('pointerup', ev(50, 50));
    expect(top.style.clipPath).toContain('26.67%');
    expect(root.classList.add).toHaveBeenCalledWith('bpl-off');
    expect(bannr.track).toHaveBeenCalledWith('interaction_start');
    expect(bannr.track).toHaveBeenCalledWith('peel_complete');
    expect(el.style.touchAction).toBe('pan-y');
    expect(bannr.exit).not.toHaveBeenCalled();

    el.fire('pointerdown', ev(10, 10)); el.fire('pointerup', ev(10, 10));
    expect(bannr.exit).toHaveBeenCalledTimes(1);
  });

  it('a short drag springs back to the visible corner; a tap does nothing before the peel', () => {
    const { fl, root, el, bannr } = makePeel({ autoPeek: false });
    el.fire('pointerdown', ev(250, 200)); el.fire('pointermove', ev(220, 170)); el.fire('pointerup', ev(220, 170));
    expect(root.classList.add).not.toHaveBeenCalled();
    expect(fl.style.width).toBe('10%');
    el.fire('pointerdown', ev(10, 10)); el.fire('pointerup', ev(10, 10));
    expect(bannr.exit).not.toHaveBeenCalled();
  });

  it('auto peek lifts the corner and springs back; mouse hover lifts it too', () => {
    const { fl, frames } = makePeel({});
    for (let i = 0; i < 26; i++) frames.shift()!(1 + i * 64);
    expect(fl.style.width).toBe('25%');
    for (let i = 26; i < 42; i++) frames.shift()!(1 + i * 64);
    expect(fl.style.width).toBe('10%');

    const h = makePeel({ autoPeek: false });
    h.el.fire('pointerenter', { pointerType: 'mouse' });
    expect(h.fl.style.width).toBe('25%');
    h.el.fire('pointerleave', { pointerType: 'mouse' });
    expect(h.fl.style.width).toBe('10%');
  });
});

describe('hover reveal runtime', () => {
  it('a tap and a hover reveal tiles; after the last one the component fades away and lets clicks through', () => {
    const tiles = [0, 1].map((i) => ({ getAttribute: () => String(i), classList: { add: vi.fn() } }));
    const root = {
      querySelectorAll: () => tiles, querySelector: () => null,
      classList: { add: vi.fn(), remove: noop }, addEventListener: noop, removeEventListener: noop,
    };
    const el = host('hoverreveal', resolveProps(hoverreveal, { timeout: 0, endDelay: 0, hint: false }), (s) => (s === '.bhr' ? root : null));
    const { bannr, frames } = run(el, hoverreveal.runtime);
    expect(el.style.touchAction).toBe('pan-y');
    const onTile = (i: number) => ({ closest: (s: string) => (s === '[data-t]' ? tiles[i] : null) });

    el.fire('pointerdown', ev(10, 10, onTile(0))); el.fire('pointerup', ev(10, 10, onTile(0)));
    expect(tiles[0]!.classList.add).toHaveBeenCalledWith('bhr-on');
    expect(bannr.exit).not.toHaveBeenCalled();

    el.fire('pointermove', ev(200, 100, onTile(1), 'mouse'));
    expect(bannr.track).toHaveBeenCalledWith('reveal_all');
    frames.shift()!(1);
    expect(root.classList.add).toHaveBeenCalledWith('bhr-gone');
    expect(el.style.pointerEvents).toBe('none');
    expect(bannr.track).toHaveBeenCalledWith('end');
  });

  it('ends after the time limit even if not everything was revealed; None keeps it; it can slide each way', () => {
    const make = (over: Record<string, string | number | boolean>) => {
      const tiles = [0, 1].map((i) => ({ getAttribute: () => String(i), classList: { add: vi.fn() } }));
      const root = {
        querySelectorAll: () => tiles, querySelector: () => null,
        classList: { add: vi.fn(), remove: noop }, addEventListener: noop, removeEventListener: noop,
      };
      const el = host('hoverreveal', resolveProps(hoverreveal, { hint: false, ...over }), (s) => (s === '.bhr' ? root : null));
      const r = run(el, hoverreveal.runtime);
      return { root, el, frames: r.frames };
    };
    const tick = (frames: Array<(t: number) => void>) => { for (let i = 0; i < 20 && frames.length > 0; i++) frames.shift()!(1 + i * 64); };
    const a = make({ timeout: 1 });
    tick(a.frames);
    expect(a.root.classList.add).toHaveBeenCalledWith('bhr-gone');
    expect(a.el.style.pointerEvents).toBe('none');
    const b = make({ timeout: 1, endAnim: 'none' });
    tick(b.frames);
    expect(b.root.classList.add).not.toHaveBeenCalledWith('bhr-gone');
    for (const d of ['left', 'right', 'up', 'down']) {
      expect(hoverreveal.render(resolveProps(hoverreveal, { endAnim: d }), {}, ctx).html).toContain(`data-end="${d}"`);
    }
    expect(hoverreveal.styles).toContain('[data-end="left"]{transform:translateX(-100%)}');
  });
});
