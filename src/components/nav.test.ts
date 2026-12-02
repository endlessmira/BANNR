import { describe, expect, it } from 'vitest';
import { carousel } from './carousel';
import { carouselset } from './carouselset';
import { NAV_BCC, NAV_BCS, navCss } from './nav';
import { listComponents } from './registry';
import { resolveProps, schemaIssues } from './settings';

const ctx = { id: 'x', sel: '#x', width: 300, height: 250 };

describe('carousel arrows and dots', () => {
  it('both carousels have the arrow and dot settings and valid schemas', () => {
    for (const d of [carousel, carouselset]) {
      expect(schemaIssues(d)).toEqual([]);
      expect(Object.keys(d.settingsSchema)).toEqual(expect.arrayContaining([
        'arrows', 'arrowIcon', 'arrowStyle', 'arrowSize', 'arrowPlacement', 'arrowX', 'arrowY', 'arrowGap', 'arrowBg', 'navColor',
        'dots', 'dotStyle', 'dotSize', 'dotPosition', 'dotX', 'dotY', 'dotColor', 'dotActiveColor',
      ]));
    }
  });

  it('defaults: circle chevrons left and right in the middle; colours accept opacity', () => {
    const css = navCss(resolveProps(carousel, { arrowBg: 'rgba(0,0,0,0.5)', navColor: '#ffffff' }), '#x', NAV_BCC);
    expect(css).toContain('#x .bcc-nav{width:28px;height:28px');
    expect(css).toContain('color:#ffffff');
    expect(css).toContain('background:rgba(0,0,0,0.5)');
    expect(css).toContain('border-radius:50%');
    expect(css).toContain('#x .bcc-prev{left:0;right:auto;top:50%;bottom:auto;margin-top:-14px;margin-left:0}');
    expect(css).toContain('rotate(45deg)');
  });

  it('other positions, styles and icons; dots move above bottom centred arrows', () => {
    const css = navCss(resolveProps(carousel, {
      arrowPlacement: 'xy', arrowStyle: 'plain', arrowIcon: 'triangle', dotStyle: 'bar',
    }), '#x', NAV_BCC);
    expect(css).toMatch(/#x \.bcc-nav\{[^}]*background:transparent/);
    expect(css).toContain('border-left:0');
    expect(css).toMatch(/#x \.bcc-dots\{[^}]*bottom:6px/);
    expect(css).toContain('#x .bcc-dot{width:17.5px');
    expect(navCss(resolveProps(carouselset, { arrowsOnHover: true }), '#y', NAV_BCS)).toContain('@media (hover:hover){#y .bcs-nav{opacity:0');
    expect(navCss(resolveProps(carouselset, { dotStyle: 'ring' }), '#y', NAV_BCS)).toContain('#y .bcs-dot.bcs-cur{');
    expect(navCss(resolveProps(carousel, { arrows: false, dots: false }), '#x', NAV_BCC)).toBe('');
  });

  it('the arrow and dot CSS is part of both rendered carousels', () => {
    expect(carousel.render(resolveProps(carousel, { arrowIcon: 'arrow' }), {}, ctx).css).toContain("content:'\\2192'");
    expect(carouselset.render(resolveProps(carouselset, { dotActiveColor: '#00ff00' }), {}, ctx).css)
      .toContain('#x .bcs-dot.bcs-cur{background:#00ff00}');
  });
});

describe('arrow placement and hint default', () => {
  it('arrows and dots at custom X / Y, kept inside the component; the distance between the arrows', () => {
    const css = navCss(resolveProps(carousel, { arrowPlacement: 'xy', arrowX: 30, arrowY: 40, arrowGap: 10, dotPosition: 'xy', dotX: 50, dotY: 60 }), '#x', NAV_BCC);
    expect(css).toContain('#x .bcc-prev{left:min(30px, calc(100% - 28px));right:auto;top:min(40px, calc(100% - 28px));bottom:auto;margin-top:0;margin-left:0}');
    expect(css).toContain('#x .bcc-next{left:min(68px, calc(100% - 28px));right:auto;top:min(40px, calc(100% - 28px));bottom:auto;margin-top:0;margin-left:0}');
    expect(css).toContain('#x .bcc-dots{left:min(50px, calc(100% - 7px));right:auto;top:min(60px, calc(100% - 7px));bottom:auto;justify-content:flex-start;');
    const plain = navCss(resolveProps(carousel, { arrowStyle: 'plain' }), '#x', NAV_BCC);
    expect(plain).toMatch(/#x \.bcc-prev\{[^}]*justify-items:start/);
    expect(plain).toMatch(/#x \.bcc-next\{[^}]*justify-items:end/);
  });

  it('the interaction hint is off by default in every component', () => {
    for (const d of listComponents()) if ('hint' in d.settingsSchema) expect(resolveProps(d, {}).hint).toBe(false);
  });
});
