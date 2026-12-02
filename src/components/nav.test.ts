import { describe, expect, it } from 'vitest';
import { carousel } from './carousel';
import { carouselset } from './carouselset';
import { NAV_BCC, NAV_BCS, navCss } from './nav';
import { listComponents } from './registry';
import { resolveProps, schemaIssues } from './settings';

const ctx = { id: 'x', sel: '#x', width: 300, height: 250 };

describe('carousel arrows and dots', () => {
  it('both carousels have the arrow and dot settings and valid schemas; removed settings are gone', () => {
    for (const d of [carousel, carouselset]) {
      expect(schemaIssues(d)).toEqual([]);
      const keys = Object.keys(d.settingsSchema);
      expect(keys).toEqual(expect.arrayContaining([
        'arrows', 'arrowIcon', 'arrowSize', 'arrowGap', 'arrowX', 'arrowY', 'navColor',
        'dots', 'dotStyle', 'dotSize', 'dotPosition', 'dotX', 'dotY', 'dotColor', 'dotActiveColor',
      ]));
      for (const k of ['arrowStyle', 'arrowBg', 'arrowPlacement']) expect(keys).not.toContain(k);
    }
  });

  it('defaults: icon-only chevrons centred as a pair covering 90 % of the width, in the middle', () => {
    const css = navCss(resolveProps(carousel, { navColor: '#ffffff' }), '#x', NAV_BCC);
    expect(css).toContain('#x .bcc-nav{width:14px;height:28px');
    expect(css).toContain('color:#ffffff');
    expect(css).toContain('background:transparent');
    expect(css).toContain('#x .bcc-prev{left:calc(50% - max(14px, 45%));right:auto;top:calc(50% - 14px);bottom:auto;margin-top:0;margin-left:0}');
    expect(css).toContain('#x .bcc-next{left:calc(50% + max(14px, 45%) - 14px);');
    expect(css).toContain('clip-path:polygon(');
  });

  it('icons are as wide as the icon; dot styles', () => {
    const css = navCss(resolveProps(carousel, { arrowIcon: 'triangle', dotStyle: 'bar' }), '#x', NAV_BCC);
    expect(css).toContain('#x .bcc-nav{width:17px;height:28px');
    expect(css).toContain('clip-path:polygon(100% 0%,0% 50%,100% 100%)');
    expect(css).toMatch(/#x \.bcc-dots\{[^}]*bottom:6px/);
    expect(css).toContain('#x .bcc-dot{width:17.5px');
    expect(navCss(resolveProps(carouselset, { arrowsOnHover: true }), '#y', NAV_BCS)).toContain('@media (hover:hover){#y .bcs-nav{opacity:0');
    expect(navCss(resolveProps(carouselset, { dotStyle: 'ring' }), '#y', NAV_BCS)).toContain('#y .bcs-dot.bcs-cur{');
    expect(navCss(resolveProps(carousel, { arrows: false, dots: false }), '#x', NAV_BCC)).toBe('');
  });

  it('the arrow and dot CSS is part of both rendered carousels', () => {
    expect(carousel.render(resolveProps(carousel, { arrowIcon: 'arrow' }), {}, ctx).css).toContain('clip-path:polygon(0% 50%');
    expect(carouselset.render(resolveProps(carouselset, { dotActiveColor: '#00ff00' }), {}, ctx).css)
      .toContain('#x .bcs-dot.bcs-cur{background:#00ff00}');
  });
});

describe('arrow placement and hint default', () => {
  it('arrows and dots at X / Y in %; Arrow distance in % of the width', () => {
    const css = navCss(resolveProps(carousel, {
      arrowX: 100, arrowY: 0, arrowGap: 50, dotPosition: 'xy', dotX: 50, dotY: 100,
    }), '#x', NAV_BCC);
    expect(css).toContain('#x .bcc-prev{left:calc(100% - max(28px, 50%));right:auto;top:0%;bottom:auto;margin-top:0;margin-left:0}');
    expect(css).toContain('#x .bcc-next{left:calc(100% + max(0px, 0%) - 14px);');
    expect(css).toContain('#x .bcc-dots{left:50%;right:auto;top:100%;bottom:auto;transform:translate(-50%,-100%);justify-content:flex-start;');
    const wide = navCss(resolveProps(carousel, { arrowGap: 487 }), '#x', NAV_BCC);
    expect(wide).toContain('#x .bcc-prev{left:calc(50% - max(14px, 50%));');
  });

  it('the interaction hint is off by default in every component', () => {
    for (const d of listComponents()) if ('hint' in d.settingsSchema) expect(resolveProps(d, {}).hint).toBe(false);
  });
});
