import { describe, expect, it, vi } from 'vitest';
import { groupFields, rowOf } from '@/editor/componentPanel/fieldGroups';
import { getComponent } from '../registry';
import { defaultProps, missingSlots, resolveProps, schemaIssues } from '../settings';
import type { ResolvedProps } from '../types';
import { lensShadow, zoom } from './index';

const ctx = { id: 'x', sel: '#x', width: 300, height: 250 };

type Ev = { pointerType?: string; clientX?: number; clientY?: number };
type Fn = (e: Ev) => void;
interface Handlers { start?: () => void; move?: (g: { event: Ev }) => void; tap?: () => boolean }
type Factory = (el: unknown, p: ResolvedProps) => unknown;
interface Loop { on: boolean; step: (dt: number) => void; start(): void; stop(): void }

/** Runs the Lens reveal runtime against a stub bannr. loops[0] hides the lens on touch, loops[1] is Reveal time. */
function mount(over: Record<string, string | number | boolean>) {
  const props = resolveProps(zoom, { hint: false, ...over });
  const reg: { factory?: Factory; h: Handlers } = { h: {} };
  const loops: Loop[] = [];
  const bannr = {
    reducedMotion: false,
    track: vi.fn(),
    define: (_type: string, f: Factory) => { reg.factory = f; },
    hint: () => () => {},
    loop: (step: (dt: number) => void) => {
      const l: Loop = { on: false, step, start() { l.on = true; }, stop() { l.on = false; } };
      loops.push(l);
      return l;
    },
    gesture: (_el: unknown, h: Handlers) => { reg.h = h; return () => {}; },
  };
  new Function('bannr', zoom.runtime)(bannr);
  const vars: Record<string, string> = {};
  const cls = new Set<string>(['bzm', 'bzm-on']);
  const root = {
    style: { transition: '', setProperty: (k: string, v: string) => { vars[k] = v; } },
    classList: { add: (c: string) => { cls.add(c); }, remove: (c: string) => { cls.delete(c); } },
  };
  const ls: Record<string, Fn[]> = {};
  const el = {
    style: {} as Record<string, string>, offsetWidth: 300, offsetHeight: 250,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 300, height: 250 }),
    querySelector: (s: string) => (s === '.bzm' ? root : null),
    addEventListener: (t: string, f: Fn) => { (ls[t] ??= []).push(f); },
    removeEventListener: () => {},
  };
  reg.factory?.(el, props);
  return {
    bannr, vars, cls, root, el, loops, h: () => reg.h,
    fire: (t: string, e: Ev) => { for (const f of ls[t] ?? []) f(e); },
  };
}

describe('lens reveal', () => {
  it('replaces Zoom under the same type; no tip text; lens 150 px and soft edge 1 px by default', () => {
    expect(getComponent('zoom')).toBe(zoom);
    expect(zoom.label).toBe('Lens reveal');
    expect(schemaIssues(zoom)).toEqual([]);
    expect(missingSlots(zoom, {})).toEqual(['Top image', 'Hidden image']);
    expect('zoom' in zoom.settingsSchema).toBe(false);
    expect('tipText' in zoom.settingsSchema).toBe(false);
    expect('tipText' in resolveProps(zoom, { tipText: 'Hover to peek' })).toBe(false);
    expect(defaultProps(zoom)).toMatchObject({
      lensSize: 150, softEdge: 1, glow: false, timedReveal: false,
      revealIdle: 'on', revealAfter: 5, revealUse: 'on', revealUseAfter: 3,
    });
  });

  it('renders the hidden image under a masked top image, with the lens in the centre; backup options', () => {
    const out = zoom.render(defaultProps(zoom), {}, ctx);
    expect(out.html.indexOf('bzm-base')).toBeLessThan(out.html.indexOf('bzm-top'));
    expect(out.html).toContain('class="bzm bzm-on"');
    expect(out.html).toContain('style="--bzx:50%;--bzy:50%"');
    expect(out.html).toContain('data-lens="1"');
    expect(out.html).not.toContain('bzm-tip');
    expect(out.css).toContain('--bzl:75px');
    expect(zoom.styles).toContain('mask-image:radial-gradient(circle at var(--bzx,50%) var(--bzy,50%)');
    expect(zoom.styles).not.toContain('bzm-tip');
    const b = (shows: string): string => zoom.backupState(resolveProps(zoom, { backupShows: shows }), {}, ctx).html;
    expect(b('lens')).toContain('class="bzm bzm-on"');
    expect(b('top')).toContain('class="bzm"');
    expect(b('top')).toContain('bzm-top');
    expect(b('hidden')).not.toContain('bzm-top');
    expect(b('hidden')).toContain('bzm-base');
  });

  it('lens lengths always have a unit, so the mask calc() stays valid (a bare 0 switched the mask off)', () => {
    for (const softEdge of [0, 12]) {
      const css = zoom.render(resolveProps(zoom, { softEdge }), {}, ctx).css;
      expect(css).toContain(`--bzs:${softEdge}px`);
      expect(css).toContain('--bzl:75px');
      expect(css).not.toMatch(/--bz[ls]:0[;}]/);
    }
  });

  it('Lens glow lights the edge inside and out, like the 50:50 line glow', () => {
    expect(lensShadow(resolveProps(zoom, { shadow: false }))).toBeUndefined();
    expect(lensShadow(defaultProps(zoom))).toBe('0 6px 20px rgba(0,0,0,0.35)');
    expect(lensShadow(resolveProps(zoom, { shadow: false, glow: true, glowColor: '#ff3ea5', glowSize: 20 })))
      .toBe('0 0 20px 5px #ff3ea5,inset 0 0 20px 5px #ff3ea5');
    expect(zoom.render(resolveProps(zoom, { glow: true }), {}, ctx).css).toContain('inset 0 0 12px 3px #ffffff');
  });

  it('settings: Lens shadow comes right after the Lens glow card; Reveal time is a card in Timing with both options', () => {
    const glow = zoom.settingsSchema.glow!;
    expect(rowOf('glow', glow)).toBe('shadow');
    expect(rowOf('glow', { ...glow, row: 'not-a-row' })).toBe('general');
    const groups = groupFields(Object.entries(zoom.settingsSchema));
    const ids = (groups.find((g) => g.id === 'appearance')?.clusters ?? []).map((c) => c.id);
    expect(ids).toContain('switch:glow');
    expect(ids.indexOf('row:shadow')).toBe(ids.indexOf('switch:glow') + 1);
    const card = groups.find((g) => g.id === 'timing')?.clusters.find((c) => c.id === 'switch:timedReveal');
    expect(card?.fields.map(([k]) => k)).toEqual(
      ['timedReveal', 'revealIdle', 'revealAfter', 'revealUse', 'revealUseAfter', 'revealStyle', 'revealLength']);
  });

  it('runtime: the mouse moves the lens and leaving hides it; on touch the first tap shows it, the next tap exits', () => {
    const m = mount({});
    expect(m.cls.has('bzm-on')).toBe(false);
    expect(m.el.style.touchAction).toBe('pan-y');
    m.fire('pointermove', { pointerType: 'mouse', clientX: 120, clientY: 80 });
    expect([m.vars['--bzx'], m.vars['--bzy']]).toEqual(['120px', '80px']);
    expect(m.cls.has('bzm-on')).toBe(true);
    expect(m.bannr.track).toHaveBeenCalledWith('interaction_start');
    expect(m.bannr.track).toHaveBeenCalledWith('peek');
    m.fire('pointerleave', { pointerType: 'mouse' });
    expect(m.cls.has('bzm-on')).toBe(false);

    const t = mount({});
    t.fire('pointerdown', { pointerType: 'touch', clientX: 150, clientY: 125 });
    expect(t.h().tap?.()).toBe(true);
    expect(t.cls.has('bzm-on')).toBe(true);
    expect(t.h().tap?.()).toBe(false);
  });

  it('Reveal time, without interaction: off by default; on, the lens grows over the banner (or the top fades) if nobody interacts', () => {
    expect(mount({}).loops[1]?.on).toBe(false);
    const m = mount({ timedReveal: true, revealAfter: 2, revealLength: 1 });
    expect(m.loops[1]?.on).toBe(true);
    m.loops[1]?.step(1999);
    expect(m.cls.has('bzm-done')).toBe(false);
    m.loops[1]?.step(1);
    expect(m.cls.has('bzm-done')).toBe(true);
    expect(m.vars['--bzr']).toBe('392px');
    expect(m.vars['--bzd']).toBe('1s');
    expect(m.root.style.transition).toBe('--bzr 1s ease-in');
    expect(m.bannr.track).toHaveBeenCalledWith('reveal_complete');
    expect(m.bannr.track).not.toHaveBeenCalledWith('interaction_start');
    m.fire('pointermove', { pointerType: 'mouse', clientX: 10, clientY: 10 });
    expect(m.bannr.track).not.toHaveBeenCalledWith('peek');

    const f = mount({ timedReveal: true, revealAfter: 1, revealStyle: 'fade' });
    f.loops[1]?.step(1000);
    expect(f.cls.has('bzm-done')).toBe(true);
    expect(f.vars['--bzr']).toBeUndefined();
  });

  it('Reveal time, after interaction: counts from the first hover or touch; an interaction cancels the other timer', () => {
    const m = mount({ timedReveal: true, revealIdle: 'off', revealUseAfter: 1 });
    expect(m.loops[1]?.on).toBe(false);
    m.fire('pointermove', { pointerType: 'mouse', clientX: 50, clientY: 50 });
    expect(m.loops[1]?.on).toBe(true);
    m.loops[1]?.step(999);
    expect(m.cls.has('bzm-done')).toBe(false);
    m.loops[1]?.step(1);
    expect(m.cls.has('bzm-done')).toBe(true);
    expect(m.bannr.track).toHaveBeenCalledWith('reveal_complete');

    const n = mount({ timedReveal: true, revealUse: 'off', revealAfter: 2 });
    n.loops[1]?.step(1000);
    n.fire('pointermove', { pointerType: 'mouse', clientX: 50, clientY: 50 });
    expect(n.loops[1]?.on).toBe(false);
    n.loops[1]?.step(5000);
    expect(n.cls.has('bzm-done')).toBe(false);
  });
});
