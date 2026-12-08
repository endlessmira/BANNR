import { describe, expect, it } from 'vitest';
import { createComponent, createProject, createSize } from '@/model/factories';
import { renderBanner } from '@/renderer';
import { defaultProps, resolveSlots } from '../settings';
import type { ResolvedProps } from '../types';
import { layerBleed, tilt } from './index';

const ctx = { id: 'x', sel: '#x', width: 300, height: 250 };
const slots = resolveSlots(tilt, { layers: [0, 1, 2].map((i) => ({ kind: 'image' as const, assetId: `a${i}` })) }, (id) => `images/${id}.png`);
const withProps = (over: Record<string, string | number | boolean>): ResolvedProps => ({ ...defaultProps(tilt), ...over });
/** The bleed insets in the markup, in layer order. */
const insets = (html: string): number[] => (html.match(/inset:-[\d.]+%/g) ?? []).map((m) => Number(m.slice(7, -1)));

describe('depth card: layer bleed and pop out', () => {
  it('layerBleed: none without depth or tilt; about 4 % for 100 px at 10° on 480 × 480; more depth or tilt needs more', () => {
    expect(layerBleed(480, 480, 0, 10)).toBe(0);
    expect(layerBleed(480, 480, 100, 0)).toBe(0);
    const b = layerBleed(480, 480, 100, 10);
    expect(b).toBeGreaterThan(3);
    expect(b).toBeLessThan(5);
    expect(layerBleed(480, 480, 200, 10)).toBeGreaterThan(b);
    expect(layerBleed(480, 480, 100, 20)).toBeGreaterThan(b);
  });

  it('Auto grows deeper layers more and never the background; the backup has the same insets, flat', () => {
    const p = defaultProps(tilt);
    expect(p.bleedMode).toBe('auto');
    const live = tilt.render(p, slots, ctx).html;
    const got = insets(live);
    expect(got).toHaveLength(2);
    expect(got[0]!).toBeLessThan(got[1]!);
    expect(live).toContain('transform:translateZ(30px)');
    const flat = tilt.backupState(p, slots, ctx).html;
    expect(insets(flat)).toEqual(got);
    expect(flat).not.toContain('translateZ');
  });

  it('Custom uses the amount on every top layer; Off draws them at their own size', () => {
    expect(insets(tilt.render(withProps({ bleedMode: 'custom', bleed: 10 }), slots, ctx).html)).toEqual([10, 10]);
    expect(insets(tilt.render(withProps({ bleedMode: 'off' }), slots, ctx).html)).toEqual([]);
  });

  it('Pop out: no bleed, the card lets layers past its edge and the background stays on the card', () => {
    const p = withProps({ popOut: true });
    const out = tilt.render(p, slots, ctx);
    expect(insets(out.html)).toEqual([]);
    expect(out.css).toContain('overflow:visible');
    expect(out.css).toContain('clip-path:inset(5.357%)');
    expect(tilt.overflowVisible?.(p)).toBe(true);
    expect(tilt.overflowVisible?.(defaultProps(tilt))).toBe(false);
  });

  it('the component box clips by default and not with Pop out', () => {
    const css = (popOut: boolean): string => {
      const size = createSize(300, 250, { elements: [createComponent({ id: 'eT', componentType: 'tilt', props: { popOut } })] });
      return renderBanner(createProject('T', { platform: 'cm360', sizes: [size] }), size.id, { resolveAsset: (id) => id }).css;
    };
    expect(css(false)).toMatch(/#[\w-]*eT\s*\{[^}]*overflow:hidden/);
    expect(css(true)).toMatch(/#[\w-]*eT\s*\{[^}]*overflow:visible/);
  });
});
