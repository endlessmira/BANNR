import { describe, expect, it } from 'vitest';
import { defaultProps, resolveProps, schemaIssues } from '../settings';
import { orbit } from './index';

const ctx = { id: 'x', sel: '#x', width: 300, height: 250 };

describe('orbit carousel arrows', () => {
  it('has the Carousel arrow settings, off by default', () => {
    expect(schemaIssues(orbit)).toEqual([]);
    const p = defaultProps(orbit);
    expect(p.arrows).toBe(false);
    expect(Object.keys(p)).toEqual(expect.arrayContaining(['arrowIcon', 'arrowSize', 'navColor', 'arrowsOnHover']));
    expect(Object.keys(p)).not.toContain('dots');
    expect(orbit.render(p, {}, ctx).html).not.toContain('data-nav');
  });
  it('renders two arrow buttons with their CSS when switched on', () => {
    const out = orbit.render(resolveProps(orbit, { arrows: true }), {}, ctx);
    expect(out.html.split('data-nav="').length - 1).toBe(2);
    expect(out.css).toContain('#x .bco-nav');
    expect(orbit.runtime).toContain("e.target.closest('[data-nav]')");
    expect(orbit.runtime).toContain("el.addEventListener('pointerdown', onNav, true);");
  });
});
