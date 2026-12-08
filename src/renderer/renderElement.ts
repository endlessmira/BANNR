import { getComponent } from '@/components/registry';
import { resolveProps, resolveSlots } from '@/components/settings';
import type { BannerElement, BoxStyle, ComponentElement, ID, Size, TextStyle } from '@/model/types';
import type { AnimationEngine } from './animation/engine';
import { INTERACTIVE_CLASS, MAX_ELEMENT_Z } from './constants';
import {
  type Decls, clamp, cssId, fontStack, paintCss, px, radiusCss, round, rule,
  safeColor, shadowCss, textShadowCss,
} from './css';
import { escapeHtml, escapeText } from './escape';

/** live = editor canvas, preview and export; backup = the static backup image. */
export type ComponentMode = 'live' | 'backup';

export interface RenderContext {
  readonly size: Size;
  readonly animation: AnimationEngine;
  readonly css: string[]; // collected rules
  /** Component types used in this size, so their code is included once. */
  readonly components: Set<string>;
  readonly componentMode: ComponentMode;
  resolveAsset(id: ID): string;
}

const VALIGN = { top: 'flex-start', middle: 'center', bottom: 'flex-end' } as const;
const HALIGN = { left: 'flex-start', center: 'center', right: 'flex-end' } as const;

/** Leaves out hidden elements and sorts by zIndex (ties keep document order). */
export function renderElements(elements: readonly BannerElement[], ctx: RenderContext): string {
  return elements
    .map((el, index) => ({ el, index }))
    .filter(({ el }) => !el.hidden)
    .sort((a, b) => a.el.zIndex - b.el.zIndex || a.index - b.index)
    .map(({ el }) => renderElement(el, ctx))
    .join('');
}

function frameDecls(el: BannerElement): Decls {
  return {
    position: 'absolute',
    left: px(el.x),
    top: px(el.y),
    width: px(el.width),
    height: px(el.height),
    'z-index': clamp(Math.round(el.zIndex), 0, MAX_ELEMENT_Z),
    opacity: el.opacity < 1 ? round(Math.max(0, el.opacity), 3) : undefined,
    rotate: el.rotation ? `${round(el.rotation)}deg` : undefined,
  };
}

/** Text layers have no box stroke: they use Text outline. */
function withoutStroke(box: BoxStyle | undefined): BoxStyle | undefined {
  if (!box?.stroke) return box;
  const b = { ...box };
  delete b.stroke;
  return b;
}

function boxDecls(box: BoxStyle | undefined): Decls {
  if (!box) return {};
  const stroke = box.stroke && box.stroke.width > 0 ? box.stroke : undefined;
  return {
    background: paintCss(box.fill),
    outline: stroke ? `${px(stroke.width)} ${stroke.style} ${safeColor(stroke.color, '#000')}` : undefined,
    'border-radius': radiusCss(box.radius),
    'box-shadow': box.shadows?.length ? box.shadows.map(shadowCss).join(',') : undefined,
  };
}

const STROKE_CSS = (sel: string): string =>
  `${sel}{position:relative}${sel}>.bnr-ts{position:absolute;inset:inherit;left:0;top:0;width:100%;height:100%;` +
  `display:inherit;flex-direction:inherit;justify-content:inherit;align-items:inherit;padding:inherit;box-sizing:border-box;` +
  `color:transparent;text-shadow:none;pointer-events:none;user-select:none}${sel}>span:not(.bnr-ts){position:relative}`;

/** The text outline sits on a copy behind the letters, so only its outer half shows (outside the letters). */
function strokeLayer(t: TextStyle, text: string): string {
  const s = t.textStroke;
  if (!s || !(s.width > 0)) return '';
  const col = safeColor(s.color, '#000');
  return `<span class="bnr-ts" aria-hidden="true" style="-webkit-text-stroke:${px(Math.round(s.width * 20) / 10)} ${col};` +
    `paint-order:stroke fill;stroke-linejoin:${s.join === 'miter' ? 'miter' : 'round'}">${escapeText(text)}</span>`;
}
const hasStroke = (t: TextStyle): boolean => !!t.textStroke && t.textStroke.width > 0;

function textDecls(t: TextStyle): Decls {
  return {
    display: 'flex',
    'flex-direction': 'column',
    'justify-content': VALIGN[t.verticalAlign],
    'font-family': fontStack(t.fontFamily),
    'font-size': px(t.fontSize),
    'font-weight': Math.round(t.fontWeight),
    'font-style': t.fontStyle === 'italic' ? 'italic' : undefined,
    'line-height': round(t.lineHeight, 3),
    'letter-spacing': t.letterSpacing ? px(t.letterSpacing) : undefined,
    color: safeColor(t.color, '#000'),
    'text-align': t.align,
    'text-transform': t.textTransform === 'none' ? undefined : t.textTransform,
    'text-shadow': t.textShadow ? textShadowCss(t.textShadow) : undefined,
    'overflow-wrap': 'break-word',
  };
}

function renderComponent(el: ComponentElement, ctx: RenderContext, id: string, frame: Decls, cls: string): string {
  const def = getComponent(el.componentType);
  if (!def) {
    // Unknown type (e.g. made by a newer BANNR): a labelled placeholder. The checklist reports it.
    ctx.css.push(rule(`#${id}`, {
      ...frame, display: 'flex', 'align-items': 'center', 'justify-content': 'center', overflow: 'hidden',
      border: '1px dashed rgba(127,127,127,0.8)', background: 'rgba(127,127,127,0.08)', color: '#888',
      'font-family': 'Arial,Helvetica,sans-serif', 'font-size': '12px',
    }));
    return `<div id="${id}" class="${cls}" data-component="${escapeHtml(el.componentType)}"><span>${escapeText(el.componentType)}</span></div>`;
  }
  ctx.components.add(def.type);
  const props = resolveProps(def, el.props, el.preset);
  const slots = resolveSlots(def, el.slots, ctx.resolveAsset);
  const rctx = { id, sel: `#${id}`, width: el.width, height: el.height, asset: ctx.resolveAsset };
  const out = ctx.componentMode === 'backup' ? def.backupState(props, slots, rctx) : def.render(props, slots, rctx);
  const cr = Math.min(2000, Math.max(0, Number(el.corners?.radius) || 0));
  const ci = Math.min(2000, Math.max(0, Number(el.corners?.images) || 0));
  ctx.css.push(rule(`#${id}`, {
    ...frame, ...(def.category === '3d' ? { rotate: undefined } : {}), overflow: def.overflowVisible?.(props) ? 'visible' : 'hidden',
    'border-radius': cr > 0 ? px(cr) : undefined,
  }));
  if (out.css) ctx.css.push(out.css);
  // Image corners: every image inside the component (products, faces, layers, slides).
  if (ci > 0) ctx.css.push(rule(`#${id} img`, { 'border-radius': `${px(ci)}!important` }));
  // Pointer-capturing components sit above the click layer and catch swipes/drags themselves.
  const interactive = def.capturesPointer && ctx.componentMode === 'live' ? ` ${INTERACTIVE_CLASS}` : '';
  // Items with their own URL: the runtime finds their click tag through this id (bannr.links).
  const linkAttr = def.itemUrls && def.itemUrls(props, el.slots).some((u) => typeof u === 'string' && u.trim() !== '')
    ? ` data-el="${escapeHtml(el.id)}"` : '';
  return `<div id="${id}"${linkAttr} class="${cls}${interactive}" data-component="${escapeHtml(def.type)}" ` +
    `data-props="${escapeHtml(JSON.stringify(props))}">${out.html}</div>`;
}

export function renderElement(el: BannerElement, ctx: RenderContext): string {
  const id = cssId(el.id);
  const sel = `#${id}`;
  const frame: Decls = { ...frameDecls(el), ...ctx.animation.elementDecls(el, ctx.size) };
  const cls = `el el-${el.type}`;

  switch (el.type) {
    case 'text':
      ctx.css.push(rule(sel, { ...frame, ...boxDecls(withoutStroke(el.box)), ...textDecls(el.textStyle) }));
      if (hasStroke(el.textStyle)) ctx.css.push(STROKE_CSS(sel));
      return `<div id="${id}" class="${cls}">${strokeLayer(el.textStyle, el.text)}<span>${escapeText(el.text)}</span></div>`;

    case 'image': {
      const src = ctx.resolveAsset(el.assetId);
      ctx.css.push(rule(sel, { ...frame, ...boxDecls(el.box), overflow: 'hidden' }));
      ctx.css.push(rule(`${sel}>img`, { display: 'block', width: '100%', height: '100%', 'object-fit': el.fit }));
      return `<div id="${id}" class="${cls}"><img src="${escapeHtml(src)}" alt="${escapeHtml(el.alt ?? '')}"></div>`;
    }

    case 'shape':
      ctx.css.push(
        rule(sel, { ...frame, ...boxDecls(el.box), ...(el.shape === 'ellipse' ? { 'border-radius': '50%' } : {}) }),
      );
      return `<div id="${id}" class="${cls}"></div>`;

    case 'button':
      // Visual only. The click layer handles all clicks.
      ctx.css.push(
        rule(sel, {
          ...frame,
          ...boxDecls(el.box),
          ...textDecls(el.textStyle),
          'flex-direction': 'row',
          'align-items': 'center',
          'justify-content': HALIGN[el.textStyle.align],
          padding: `${px(el.padding.y)} ${px(el.padding.x)}`,
          'white-space': 'nowrap',
          overflow: 'hidden',
        }),
      );
      if (hasStroke(el.textStyle)) ctx.css.push(STROKE_CSS(sel));
      return `<div id="${id}" class="${cls}">${strokeLayer(el.textStyle, el.label)}<span>${escapeText(el.label)}</span></div>`;

    case 'group':
      ctx.css.push(rule(sel, frame));
      return `<div id="${id}" class="${cls}">${renderElements(el.children, ctx)}</div>`;

    case 'component':
      return renderComponent(el, ctx, id, frame, cls);

    default: {
      const never: never = el;
      throw new Error(`Unknown element type: ${(never as { type: string }).type}`);
    }
  }
}
