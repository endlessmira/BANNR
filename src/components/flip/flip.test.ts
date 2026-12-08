import { describe, expect, it, vi } from 'vitest';
import { defaultProps, resolveProps } from '../settings';
import type { ResolvedProps } from '../types';
import { flip, flipTransform } from './index';

const ctx = { id: 'x', sel: '#x', width: 300, height: 250 };

type Ev = { pointerType?: string };
type Fn = (e: Ev) => void;
type G = { dx: number; dy: number; vx: number; vy: number };
interface Handlers { start?: () => void; move?: (g: G) => void; end?: (g: G) => void; tap?: () => boolean }
type Factory = (el: unknown, p: ResolvedProps) => unknown;

/** Runs the Flip runtime against a stub bannr (define, loop, gesture) with one card. */
function mount(over: Record<string, string | number | boolean>) {
  const props = resolveProps(flip, { hint: false, ...over });
  const reg: { factory?: Factory; h: Handlers; step?: (dt: number) => void } = { h: {} };
  const loop: { on: boolean; start(): void; stop(): void } = {
    on: false,
    start() { loop.on = true; },
    stop() { loop.on = false; },
  };
  const bannr = {
    reducedMotion: false,
    track: vi.fn(),
    define: (_type: string, f: Factory) => { reg.factory = f; },
    hint: () => () => {},
    loop: (s: (dt: number) => void) => { reg.step = s; return loop; },
    gesture: (_el: unknown, h: Handlers) => { reg.h = h; return () => {}; },
  };
  new Function('bannr', flip.runtime)(bannr);
  const card = { style: {} as Record<string, string> };
  const root = { querySelectorAll: () => [card] };
  const ls: Record<string, Fn[]> = {};
  const el = {
    style: {} as Record<string, string>, offsetWidth: 300, offsetHeight: 250,
    querySelector: (s: string) => (s === '.bcf' ? root : null),
    addEventListener: (t: string, f: Fn) => { (ls[t] ??= []).push(f); },
    removeEventListener: () => {},
  };
  reg.factory?.(el, props);
  return {
    bannr, card, el, loop, h: () => reg.h,
    step: (dt: number) => reg.step?.(dt),
    fire: (t: string, e: Ev) => { for (const f of ls[t] ?? []) f(e); },
  };
}

describe('flip: angle, flip on, auto peek', () => {
  it('Angle: 0° flips sideways (default), 90° up and down, diagonals around a tilted axis', () => {
    expect(defaultProps(flip).angle).toBe(0);
    expect(flipTransform(0, 180)).toBe('rotateY(180deg)');
    expect(flipTransform(90, 180)).toBe('rotateX(-180deg)');
    expect(flipTransform(180, 180)).toBe('rotateY(-180deg)');
    expect(flipTransform(45, 180)).toBe('rotate3d(-0.7071,0.7071,0,180deg)');
    const out = flip.render(resolveProps(flip, { angle: 90 }), {}, ctx);
    expect(out.css).toContain('rotateX(-180deg)');
    expect(out.html).not.toContain('data-dir');
  });

  it('old layers: Up and down becomes 90°; no Preset picker, but Flip Parallax still applies', () => {
    expect(resolveProps(flip, { direction: 'v' }).angle).toBe(90);
    expect(resolveProps(flip, { direction: 'h' }).angle).toBe(0);
    expect(resolveProps(flip, { direction: 'v', angle: 30 }).angle).toBe(30);
    expect('direction' in resolveProps(flip, { direction: 'v' })).toBe(false);
    expect(flip.hidePresetPicker).toBe(true);
    expect(resolveProps(flip, {}, 'parallax').style).toBe('parallax');
  });

  it('runtime: 90° flips up and down; Tap ignores drags', () => {
    const m = mount({ autoPeek: false, angle: 90 });
    expect(m.el.style.touchAction).toBe('pan-x');
    expect(m.h().tap?.()).toBe(true);
    expect(m.card.style.transform).toBe('rotateX(-180deg)');

    const t = mount({ autoPeek: false, interaction: 'tap' });
    expect(t.el.style.touchAction).toBe('manipulation');
    t.h().move?.({ dx: 150, dy: 0, vx: 1, vy: 0 });
    t.h().end?.({ dx: 150, dy: 0, vx: 1, vy: 0 });
    expect(t.card.style.transform).toBeUndefined();
  });

  it('runtime: Drag flips by dragging and a tap on the front opens the landing page; Hover follows the mouse', () => {
    const d = mount({ autoPeek: false, interaction: 'drag' });
    expect(d.h().tap?.()).toBe(false);
    d.h().move?.({ dx: 150, dy: 0, vx: 1, vy: 0 });
    expect(d.card.style.transform).toBe('rotateY(90deg)');
    d.h().end?.({ dx: 150, dy: 0, vx: 1, vy: 0 });
    expect(d.card.style.transform).toBe('rotateY(180deg)');
    expect(d.bannr.track).toHaveBeenCalledWith('flip');

    const v = mount({ autoPeek: false, interaction: 'hover' });
    v.fire('pointerenter', { pointerType: 'touch' });
    expect(v.card.style.transform).toBeUndefined();
    v.fire('pointerenter', { pointerType: 'mouse' });
    expect(v.card.style.transform).toBe('rotateY(180deg)');
    expect(v.bannr.track).toHaveBeenCalledWith('flip');
    expect(v.h().tap?.()).toBe(false);
    v.fire('pointerleave', { pointerType: 'mouse' });
    expect(v.card.style.transform).toBe('rotateY(0deg)');
  });

  it('auto peek: delay, number of peeks, time on the back and time between, then it stops', () => {
    const m = mount({ autoPeek: true, peekDelay: 1, peekCount: 2, peekHold: 1, peekGap: 1 });
    expect(m.loop.on).toBe(true);
    m.step(999);
    expect(m.card.style.transform).toBeUndefined();
    m.step(1);
    expect(m.card.style.transform).toBe('rotateY(180deg)');
    m.step(1000);
    expect(m.card.style.transform).toBe('rotateY(0deg)');
    m.step(1000);
    expect(m.card.style.transform).toBe('rotateY(180deg)');
    m.step(1000);
    expect(m.card.style.transform).toBe('rotateY(0deg)');
    expect(m.loop.on).toBe(false);
    expect(m.bannr.track).not.toHaveBeenCalledWith('flip');
  });
});
