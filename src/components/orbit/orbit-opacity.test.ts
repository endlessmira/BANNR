import { describe, expect, it } from 'vitest';
import { defaultProps, resolveProps } from '../settings';
import { orbit, placeItem } from './index';

const ctx = { id: 'x', sel: '#x', width: 300, height: 250 };
const opacities = (html: string) => [...html.matchAll(/opacity:([\d.]+);z-index/g)].map((m) => m[1]);

describe('orbit carousel: back items opacity', () => {
  it('keeps the old look by default (45 %)', () => {
    expect(defaultProps(orbit).backOpacity).toBe(45);
    expect(placeItem(0, 4, 0, 100, 0)).toBe(placeItem(0, 4, 0, 100, 0, 0.45));
    expect(placeItem(2, 4, 0, 100, 0)).toContain('opacity:0.45;');
  });
  it('100 % = no item fades', () => {
    const html = orbit.render(resolveProps(orbit, { backOpacity: 100 }), {}, ctx).html;
    expect(new Set(opacities(html))).toEqual(new Set(['1.00']));
    expect(orbit.runtime).toContain('s.opacity = (bo + (1 - bo) * k).toFixed(2);');
  });
  it('arrows are handled before the gesture, so they never open the landing page', () => {
    expect(orbit.runtime).toContain("el.addEventListener('pointerdown', onNav, true);");
    expect(orbit.runtime).not.toContain('downT');
  });
});
