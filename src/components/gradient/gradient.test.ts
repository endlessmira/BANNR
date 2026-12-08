import { describe, expect, it } from 'vitest';
import { defaultProps, resolveProps, schemaIssues } from '../settings';
import { gradient_, loopGradient } from './index';

const ctx = { id: 'x', sel: '#x', width: 300, height: 250 };
const out = (over: Record<string, string | number>) => gradient_.render(resolveProps(gradient_, over), {}, ctx);

describe('animated gradient: sweep and colour loop', () => {
  it('Sweep stays the default and works as before', () => {
    expect(schemaIssues(gradient_)).toEqual([]);
    expect(defaultProps(gradient_).motion).toBe('sweep');
    const o = out({});
    expect(o.css).toContain('animation:bc-grad-move 6s ease-in-out 0s 4 alternate both');
    expect(o.css).toContain('background-size:400% 400%');
    expect(o.css).not.toContain('bc-grad-cycle');
    expect(o.html).toBe('<div class="bc-grad"><div class="bc-grad-f"></div></div>');
  });

  it('Rotation: a strip with the colours twice flows through a square turned to the Angle', () => {
    const o = out({ motion: 'rotate' });
    expect(o.html).toContain('class="bc-grad-s"');
    expect(o.css).toContain('linear-gradient(90deg,#f2a902,#ff3ea5,#7c3aed,#f2a902,#ff3ea5,#7c3aed,#f2a902)');
    expect(o.css).toContain('animation:bc-grad-cycle 6s linear 0s 4 normal both');
    expect(o.css).toContain('width:393px');
    expect(o.css).toContain('width:786px');
    expect(o.css).toContain('margin:-196.5px 0 0 -196.5px');
    expect(o.css).toContain('transform:rotate(45deg)');
    expect(o.css).not.toContain('bc-grad-move');
    expect(gradient_.styles).toContain('@keyframes bc-grad-cycle{from{transform:translateX(0)}to{transform:translateX(-50%)}}');
  });

  it('the loop has no seam: it starts and ends on colour 1 with every colour twice; old "both" becomes Sweep', () => {
    expect(loopGradient(resolveProps(gradient_, { colorCount: 2 }))).toBe('linear-gradient(90deg,#f2a902,#ff3ea5,#f2a902,#ff3ea5,#f2a902)');
    expect(out({ motion: 'rotate', angle: 90 }).css).toContain('transform:rotate(0deg)');
    expect(resolveProps(gradient_, { motion: 'both' }).motion).toBe('sweep');
  });

  it('only as many colour fields as the Colours slider picks; the count is a whole number', () => {
    const shown = (n: number): string[] => {
      const p = resolveProps(gradient_, { colorCount: n });
      return ['color1', 'color2', 'color3', 'color4', 'color5'].filter((k) => {
        const w = gradient_.settingsSchema[k]?.when;
        return !w || w.is.includes(String(p[w.key]));
      });
    };
    expect(shown(2)).toEqual(['color1', 'color2']);
    expect(shown(3)).toEqual(['color1', 'color2', 'color3']);
    expect(shown(5)).toEqual(['color1', 'color2', 'color3', 'color4', 'color5']);
    expect(resolveProps(gradient_, { colorCount: 3.4 }).colorCount).toBe(3);
    expect(shown(3.4)).toEqual(['color1', 'color2', 'color3']);
  });

  it('the backup is still for both motions', () => {
    const sweep = gradient_.backupState(defaultProps(gradient_), {}, ctx).css;
    expect(sweep).toContain('animation:none');
    expect(sweep).toContain('linear-gradient(135deg,');
    const loop = gradient_.backupState(resolveProps(gradient_, { motion: 'rotate' }), {}, ctx).css;
    expect(loop).toContain('animation:none');
    expect(loop).toContain('transform:rotate(45deg)');
  });
});
