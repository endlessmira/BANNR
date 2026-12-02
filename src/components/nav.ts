import { type Decls, px, round, rule, safeColor } from '@/renderer/css';
import type { ResolvedProps, SettingsSchema } from './types';

/**
 * Shared arrows and dots for the Carousel and the Carousel Set. The markup (buttons with data-nav,
 * dots with data-i) comes from each carousel; this file adds the settings and the per-layer CSS.
 * The CSS is scoped to the layer (#id), so it overrides the carousels' base styles.
 * Arrows are always drawn icon only, exactly as wide as the icon.
 */
export interface NavNames { pre: string; on: string }
export const NAV_BCC: NavNames = { pre: 'bcc', on: 'bcc-on' };
export const NAV_BCS: NavNames = { pre: 'bcs', on: 'bcs-cur' };

const ARROWS = { key: 'arrows', is: ['true'] } as const;
const DOTS = { key: 'dots', is: ['true'] } as const;
const DOT_XY = { key: 'dotPosition', is: ['xy'] } as const;

export const NAV_FIELDS: SettingsSchema = {
  arrows: { type: 'toggle', label: 'Arrows', default: true },
  arrowIcon: {
    type: 'select', label: 'Arrow icon', default: 'chevron', when: ARROWS,
    options: [['chevron', 'Chevron'], ['bold', 'Bold chevron'], ['triangle', 'Triangle'], ['arrow', 'Arrow ←→']],
  },
  arrowSize: { type: 'number', label: 'Arrow size', default: 28, min: 16, max: 72, suffix: 'px', when: ARROWS },
  arrowGap: { type: 'number', label: 'Arrow distance', default: 90, min: 0, max: 100, suffix: '%', when: ARROWS },
  arrowX: { type: 'number', label: 'Arrow X', default: 50, min: 0, max: 100, suffix: '%', when: ARROWS },
  arrowY: {
    type: 'number', label: 'Arrow Y', default: 50, min: 0, max: 100, suffix: '%', when: ARROWS,
    help: 'Arrow distance = how much of the width the pair covers, from the outer edge of the left arrow to the outer edge of the right arrow (100 % = both edges). X and Y place the pair: 0 = left / top edge, 50 = centre, 100 = right / bottom edge.',
  },
  navColor: { type: 'color', label: 'Arrow colour', default: '#111111', when: ARROWS },
  arrowsOnHover: {
    type: 'toggle', label: 'Show arrows only on mouse hover', default: false, when: ARROWS,
    help: 'Phones and tablets always show them.',
  },
  dots: { type: 'toggle', label: 'Dots', default: true },
  dotStyle: {
    type: 'select', label: 'Dot style', default: 'dot', when: DOTS,
    options: [['dot', 'Dots'], ['ring', 'Rings'], ['bar', 'Bars'], ['square', 'Squares']],
  },
  dotSize: { type: 'number', label: 'Dot size', default: 7, min: 3, max: 24, suffix: 'px', when: DOTS },
  dotPosition: {
    type: 'select', label: 'Dot position', default: 'bottom', when: DOTS,
    options: [['bottom', 'Bottom centre'], ['bottom-left', 'Bottom left'], ['bottom-right', 'Bottom right'], ['top', 'Top centre'], ['xy', 'Custom X / Y']],
  },
  dotX: { type: 'number', label: 'Dot X', default: 50, min: 0, max: 100, suffix: '%', when: DOT_XY },
  dotY: {
    type: 'number', label: 'Dot Y', default: 50, min: 0, max: 100, suffix: '%', when: DOT_XY,
    help: 'X and Y place the row of dots in % of the component: 0 = left / top edge, 50 = centre, 100 = right / bottom edge.',
  },
  dotColor: { type: 'color', label: 'Dot colour', default: 'rgba(17,17,17,0.35)', when: DOTS },
  dotActiveColor: { type: 'color', label: 'Active dot colour', default: '#111111', when: DOTS },
};

const A = 'auto';
const L = (v: number): string => `${round(v, 2)}px`;
const P = (v: number): string => `${round(v, 2)}%`;

/** A percentage between 0 and 100. */
function pct(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0;
}

/** P % plus R px, e.g. "calc(50% - 14px)". */
function at(p: number, r: number): string {
  const pp = round(p, 2);
  const rr = round(r, 2);
  if (rr === 0) return `${pp}%`;
  return `calc(${pp}% ${rr < 0 ? '-' : '+'} ${Math.abs(rr)}px)`;
}

/** Width of an arrow: exactly as wide as the icon, so 0 % touches the edge. */
function arrowWidth(icon: string, s: number): number {
  return icon === 'arrow' ? s : icon === 'triangle' ? Math.round(s * 0.6) : Math.round(s * 0.5);
}

/**
 * The arrow pair, placed as a whole at X / Y %. The pair covers Arrow distance % of the width
 * (outer edge to outer edge), but never less than the two arrows themselves.
 */
function arrowPos(p: ResolvedProps, s: number, w: number): [Decls, Decls] {
  const x = pct(p.arrowX);
  const y = pct(p.arrowY);
  const g = pct(p.arrowGap);
  const k = x / 100;
  const pair = 2 * w;
  const before = `max(${L(k * pair)}, ${P(k * g)})`;
  const after = `max(${L((1 - k) * pair)}, ${P((1 - k) * g)})`;
  const top = at(y, -(y / 100) * s);
  const base: Decls = { right: A, top, bottom: A, 'margin-top': '0', 'margin-left': '0' };
  return [
    { left: `calc(${P(x)} - ${before})`, ...base },
    { left: `calc(${P(x)} + ${after} - ${L(w)})`, ...base },
  ];
}

type Pts = ReadonlyArray<readonly [number, number]>;
const CHEVRON: Pts = [[100, 0], [0, 50], [100, 100], [100, 82], [38, 50], [100, 18]];
const SHAPES: Readonly<Record<string, Pts>> = {
  chevron: CHEVRON,
  bold: [[100, 0], [0, 50], [100, 100], [100, 70], [52, 50], [100, 30]],
  triangle: [[100, 0], [0, 50], [100, 100]],
  arrow: [[0, 50], [45, 10], [45, 38], [100, 38], [100, 62], [45, 62], [45, 90]],
};
const poly = (pts: Pts, flip: boolean): string =>
  `polygon(${pts.map(([x, y]) => `${flip ? 100 - x : x}% ${y}%`).join(',')})`;

/** The icon fills its box edge to edge (drawn with clip-path). */
function iconRules(icon: string, b: string): string[] {
  const pts = SHAPES[icon] ?? CHEVRON;
  const base: Decls = {
    content: "''", position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', display: 'block',
    margin: '0', border: '0', background: 'currentColor', transform: 'none',
  };
  return [
    rule(`${b}-prev::before`, { ...base, 'clip-path': poly(pts, false) }),
    rule(`${b}-next::before`, { ...base, 'clip-path': poly(pts, true) }),
  ];
}

/** Per-layer CSS for the arrows and dots. Empty if both are switched off. */
export function navCss(p: ResolvedProps, sel: string, n: NavNames): string {
  const out: string[] = [];
  const b = `${sel} .${n.pre}`;

  if (p.arrows === true) {
    const s = Number(p.arrowSize);
    const icon = String(p.arrowIcon);
    const w = arrowWidth(icon, s);
    out.push(rule(`${b}-nav`, {
      width: px(w), height: px(s), margin: '0', padding: '0', 'font-size': '0', 'line-height': '0',
      display: 'block', 'box-sizing': 'border-box', color: safeColor(String(p.navColor), '#111'), opacity: 1,
      background: 'transparent', border: '0', 'border-radius': '0',
    }));
    const [prev, next] = arrowPos(p, s, w);
    out.push(rule(`${b}-prev`, prev), rule(`${b}-next`, next), ...iconRules(icon, b));
    if (p.arrowsOnHover === true) {
      out.push(`@media (hover:hover){${b}-nav{opacity:0;transition:opacity .2s}${sel}:hover .${n.pre}-nav{opacity:1}}`);
    }
  }

  if (p.dots === true) {
    const d = Number(p.dotSize);
    const col = safeColor(String(p.dotColor), 'rgba(17,17,17,0.35)');
    const act = safeColor(String(p.dotActiveColor), '#111');
    const ds = String(p.dotStyle);
    const pos = String(p.dotPosition);
    const six = px(6);
    let place: Decls;
    if (pos === 'xy') {
      const x = round(pct(p.dotX), 2);
      const y = round(pct(p.dotY), 2);
      place = { left: `${x}%`, right: A, top: `${y}%`, bottom: A, transform: `translate(-${x}%,-${y}%)`, 'justify-content': 'flex-start' };
    } else {
      place = {
        left: pos === 'bottom-right' ? A : pos === 'bottom-left' ? six : '0',
        right: pos === 'bottom-left' ? A : pos === 'bottom-right' ? six : '0',
        top: pos === 'top' ? six : A,
        bottom: pos === 'top' ? A : six,
        transform: 'none',
        'justify-content': pos === 'bottom-left' ? 'flex-start' : pos === 'bottom-right' ? 'flex-end' : 'center',
      };
    }
    out.push(rule(`${b}-dots`, { ...place, 'align-items': 'center', gap: px(Math.max(4, round(d * 0.8, 1))) }));
    const ring = px(Math.max(1.5, round(d / 5, 1)));
    out.push(rule(`${b}-dot`, {
      width: ds === 'bar' ? px(round(d * 2.5, 1)) : px(d),
      height: ds === 'bar' ? px(Math.max(2, round(d * 0.45, 1))) : px(d),
      opacity: 1,
      'border-radius': ds === 'square' ? px(Math.max(1, round(d * 0.2, 1))) : px(d),
      background: ds === 'ring' ? 'transparent' : col,
      'box-shadow': ds === 'ring' ? `inset 0 0 0 ${ring} ${col}` : 'none',
      transition: 'background-color .2s,box-shadow .2s',
    }));
    out.push(rule(`${b}-dot.${n.on}`, ds === 'ring' ? { background: act, 'box-shadow': `inset 0 0 0 ${ring} ${act}` } : { background: act }));
  }
  return out.join('\n');
}
