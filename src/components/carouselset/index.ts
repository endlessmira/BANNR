import { fontStack, px, round, rule, safeColor } from '@/renderer/css';
import { escapeHtml, escapeText } from '@/renderer/escape';
import { HINT_FIELD, TAP_FIELD, THREE_CSS, faceContent } from '../three';
import { NAV_BCS, NAV_FIELDS, navCss } from '../nav';
import { TRANSITION_JS } from '../transitions';
import type { ComponentDefinition, ComponentRenderCtx, ResolvedItem, ResolvedProps, SettingsSchema } from '../types';

/**
 * CAROUSEL SET: a multi-level carousel. Each layer (up to 4) is its own carousel track across all slides (2–6),
 * stacked on top of each other. A layer's type, look, position and transition are set once; each slide only
 * holds that layer's content (an image or a text). All layers change slide at the same moment; a layer's
 * delay offsets its own transition. Layers move with the Carousel's own transitions (transitions.ts): the old
 * content leaves while the new one comes in, and going back reverses the motion. Only slide changes animate.
 */
const TEXT = { key: 'kind', is: ['text'] } as const;
const IMAGE = { key: 'kind', is: ['image'] } as const;
const SIZED = { key: 'place', is: ['center', 'top', 'bottom', 'left', 'right', 'custom'] } as const;
const CUSTOM = { key: 'place', is: ['custom'] } as const;

const FX: ReadonlyArray<readonly [string, string]> = [
  ['none', 'None'], ['fade', 'Fade'], ['slide-left', 'Slide left ←'], ['slide-right', 'Slide right →'],
  ['slide-up', 'Slide up ↑'], ['slide-down', 'Slide down ↓'], ['zoom', 'Zoom'], ['grow', 'Grow'], ['shrink', 'Shrink'], ['blur', 'Blur'],
  ['pop', 'Pop'], ['windmill', 'Windmill'], ['card', 'Card slider'], ['flip', 'Flip'],
];

/** One layer = one carousel track. Set once, used on every slide. */
const LAYER: SettingsSchema = {
  lid: { type: 'text', label: 'Layer id', default: '', hidden: true },
  kind: { type: 'select', label: 'Type', default: 'image', options: [['image', 'Image'], ['text', 'Text']] },
  fit: { type: 'select', label: 'Image fit', default: 'contain', options: [['contain', 'Contain'], ['cover', 'Cover']], when: IMAGE },
  fontFamily: { type: 'font', label: 'Font', default: 'Arial', when: TEXT },
  fontSize: { type: 'slider', label: 'Text size', default: 12, min: 3, max: 40, step: 0.5, suffix: '% of height', when: TEXT },
  fontWeight: { type: 'select', label: 'Weight', default: '700', options: [['400', 'Regular'], ['700', 'Bold'], ['900', 'Black']], when: TEXT },
  color: { type: 'color', label: 'Text colour', default: '#111111', when: TEXT },
  align: { type: 'select', label: 'Align', default: 'center', options: [['left', 'Left'], ['center', 'Center'], ['right', 'Right']], when: TEXT },
  vAlign: { type: 'select', label: 'Vertical', default: 'middle', options: [['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']], when: TEXT },
  place: {
    type: 'select', label: 'Position', default: 'center',
    options: [['center', 'Centre'], ['fill', 'Fill the slide'], ['top', 'Top'], ['bottom', 'Bottom'], ['left', 'Left'], ['right', 'Right'], ['custom', 'Custom (X / Y)']],
  },
  x: { type: 'number', label: 'X', default: 10, min: -50, max: 150, suffix: '%', when: CUSTOM },
  y: { type: 'number', label: 'Y', default: 10, min: -50, max: 150, suffix: '%', when: CUSTOM },
  w: { type: 'number', label: 'Width', default: 100, min: 1, max: 100, suffix: '%', when: SIZED },
  h: { type: 'number', label: 'Height', default: 100, min: 1, max: 100, suffix: '%', when: SIZED },
  effect: { type: 'select', label: 'Transition', default: 'fade', options: FX, help: 'How this layer changes from slide to slide, like the Carousel.' },
  delay: { type: 'number', label: 'Delay', default: 0, min: 0, max: 10, step: 0.1, suffix: 's' },
  duration: { type: 'number', label: 'Length', default: 0.5, min: 0.1, max: 5, step: 0.1, suffix: 's' },
};

/** What a slide holds for one layer. The type follows the layer. */
const CONTENT: SettingsSchema = {
  lid: { type: 'text', label: 'Layer id', default: '', hidden: true },
  kind: { type: 'select', label: 'Type', default: 'image', options: [['image', 'Image'], ['text', 'Text']], hidden: true },
  image: { type: 'image', label: 'Image', default: '', when: IMAGE },
  text: { type: 'text', label: 'Text', default: 'Your headline', multiline: true, maxLength: 200, when: TEXT },
};

const FIRST_LAYER: ResolvedItem = { lid: 'L1', kind: 'image', place: 'center', w: 100, h: 100, effect: 'zoom', delay: 0, duration: 0.5 };
const FIRST_CONTENT: ResolvedItem = { lid: 'L1', kind: 'image', image: '', text: 'Your headline' };
const sample = (): ResolvedItem => ({ content: [{ ...FIRST_CONTENT }] });

const SLIDE: SettingsSchema = {
  // Slides are transparent: the layers under the component show through.
  content: {
    type: 'group', label: 'Content', itemLabel: 'Layer', min: 0, max: 4, layout: 'list', fixed: true,
    fields: CONTENT, default: [{ ...FIRST_CONTENT }],
  },
  // Edited in the Carousel Set editor (Slide N URL).
  url: { type: 'text', label: 'Click-through URL', default: '', maxLength: 2048, hidden: true },
};

const SCHEMA: SettingsSchema = {
  layers: { type: 'group', label: 'Layers', itemLabel: 'Layer', min: 1, max: 4, layout: 'list', fields: LAYER, default: [FIRST_LAYER] },
  slides: {
    type: 'group', label: 'Slides', itemLabel: 'Slide', min: 2, max: 6, layout: 'tabs', fields: SLIDE,
    default: [sample(), sample(), sample()], selectProp: 'editSlide',
  },
  editSlide: { type: 'number', label: 'Slide shown in the editor', default: 1, min: 1, max: 6, step: 1, hidden: true },
  autoAdvance: { type: 'toggle', label: 'Auto-advance', default: true },
  interval: { type: 'slider', label: 'Seconds per slide', default: 4, min: 1.5, max: 12, step: 0.5, suffix: 's', help: 'Leave time for the layer transitions.' },
  autoStop: {
    type: 'number', label: 'Auto-advance stops after', default: 15, min: 3, max: 30, suffix: 's',
    help: 'Keeps the banner within the animation limit (30 s by default).',
  },
  loop: { type: 'toggle', label: 'Loop (wrap around)', default: true, help: 'Needs at least 3 slides.' },
  ...NAV_FIELDS,
  ...HINT_FIELD,
  ...TAP_FIELD,
};

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const recs = (v: unknown): Rec[] => (Array.isArray(v) ? v.filter(isRec) : []);
const omit = (r: Rec, keys: readonly string[]): Rec => Object.fromEntries(Object.entries(r).filter(([k]) => !keys.includes(k)));
const str = (v: unknown, d: string): string => (typeof v === 'string' ? v : d);

/**
 * Brings stored props into the multi-level shape. Safe to run on every read:
 * - v1 sets (every slide had its own layers): layer N's settings come from slide 1, each slide keeps its content;
 * - every layer gets a stable id, and every slide gets exactly one content item per layer (matched by id),
 *   so adding, removing or moving a layer updates every slide.
 */
export function upgradeSetProps(raw: Readonly<Rec>): Rec {
  const rawSlides = Array.isArray(raw.slides) ? recs(raw.slides) : null;
  let layers: Rec[];
  if (Array.isArray(raw.layers)) layers = recs(raw.layers);
  else {
    const v1 = rawSlides?.find((s) => Array.isArray(s.layers));
    layers = v1 ? recs(v1.layers).map((l) => omit(l, ['image', 'text'])) : [{ ...FIRST_LAYER }];
  }
  layers = layers.slice(0, 4);
  if (layers.length === 0) layers = [{ ...FIRST_LAYER }];
  const used = new Set<string>();
  layers = layers.map((l) => {
    const id = typeof l.lid === 'string' && l.lid !== '' && !used.has(l.lid) ? l.lid : '';
    if (id) used.add(id);
    return { ...l, lid: id };
  });
  let next = 1;
  layers = layers.map((l) => {
    if (l.lid) return l;
    while (used.has(`L${next}`)) next++;
    const id = `L${next}`;
    used.add(id);
    return { ...l, lid: id };
  });
  const slides = (rawSlides ?? [{}, {}, {}]).map((s) => {
    const own = Array.isArray(s.content) ? recs(s.content) : recs(s.layers);
    const content = layers.map((l, j) => {
      const byId = own.find((c) => c.lid === l.lid);
      const atIndex = own[j];
      const c: Rec = byId ?? (atIndex && !atIndex.lid ? atIndex : {});
      return { lid: l.lid, kind: l.kind === 'text' ? 'text' : 'image', image: str(c.image, ''), text: str(c.text, 'Your headline') };
    });
    return { ...omit(s, ['layers']), content };
  });
  return { ...raw, layers, slides };
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** [x, y, width, height] in % of the slide. */
export function layerBox(l: ResolvedItem): [number, number, number, number] {
  const place = String(l.place);
  if (place === 'fill') return [0, 0, 100, 100];
  const w = clamp(Number(l.w) || 100, 1, 100);
  const h = clamp(Number(l.h) || 100, 1, 100);
  const cx = (100 - w) / 2;
  const cy = (100 - h) / 2;
  switch (place) {
    case 'top': return [cx, 5, w, h];
    case 'bottom': return [cx, Math.max(0, 95 - h), w, h];
    case 'left': return [5, cy, w, h];
    case 'right': return [Math.max(0, 95 - w), cy, w, h];
    case 'custom': return [Number(l.x) || 0, Number(l.y) || 0, w, h];
    default: return [cx, cy, w, h];
  }
}

const JUSTIFY: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' };
const VERTICAL: Record<string, string> = { top: 'flex-start', middle: 'center', bottom: 'flex-end' };
const itemsOf = (v: unknown): ResolvedItem[] => (Array.isArray(v) ? (v as ResolvedItem[]) : []);

function renderContent(l: ResolvedItem, c: ResolvedItem, ctx: ComponentRenderCtx, asset: (id: string) => string, n: number): string {
  if (l.kind === 'text') {
    const al = String(l.align);
    const ts = `font-family:${fontStack(String(l.fontFamily))};font-size:${round((ctx.height * Number(l.fontSize)) / 100, 1)}px;` +
      `font-weight:${Number(l.fontWeight) || 700};color:${safeColor(String(l.color), '#111')};text-align:${al};` +
      `justify-content:${JUSTIFY[al] ?? 'center'};align-items:${VERTICAL[String(l.vAlign)] ?? 'center'}`;
    return `<div class="bcs-t" style="${escapeHtml(ts)}"><span>${escapeText(String(c.text ?? ''))}</span></div>`;
  }
  const id = String(c.image ?? '');
  return id
    ? `<img src="${escapeHtml(asset(id))}" alt="" draggable="false" style="object-fit:${l.fit === 'cover' ? 'cover' : 'contain'}">`
    : faceContent(undefined, 'contain', n, 'Image');
}

function output(p: ResolvedProps, ctx: ComponentRenderCtx, backup: boolean) {
  const asset = ctx.asset ?? ((id: string) => id);
  const layers = itemsOf(p.layers);
  const slides = itemsOf(p.slides);
  const n = slides.length;
  const show = backup ? 0 : clamp(Math.round(Number(p.editSlide)) - 1, 0, Math.max(0, n - 1));

  const html = layers.map((l, j) => {
    const [x, y, w, h] = layerBox(l).map((v) => round(v, 2));
    const style = `left:${x}%;top:${y}%;width:${w}%;height:${h}%;z-index:${j + 1}`;
    const d = round(Math.max(0, Number(l.delay) || 0), 2);
    const t = round(Math.max(0.05, Number(l.duration) || 0.5), 2);
    const cells = slides.map((s, i) => {
      const c: ResolvedItem = itemsOf(s.content)[j] ?? {};
      return `<div class="bcs-c${i === show ? ' bcs-on' : ''}" data-s="${i}" data-link="${i}">${renderContent(l, c, ctx, asset, i * 4 + j)}</div>`;
    }).join('');
    return `<div class="bcs-l" data-l="${j}" data-fx="${escapeHtml(String(l.effect))}" data-d="${d}" data-t="${t}" style="${escapeHtml(style)}">${cells}</div>`;
  }).join('');

  const nav = p.arrows === true && n > 1
    ? '<button type="button" class="bcs-nav bcs-prev" data-nav="prev" aria-label="Previous">‹</button>' +
      '<button type="button" class="bcs-nav bcs-next" data-nav="next" aria-label="Next">›</button>'
    : '';
  const dots = p.dots === true && n > 1
    ? `<div class="bcs-dots">${slides.map((_, j) => `<i class="bcs-dot${j === show ? ' bcs-cur' : ''}" data-i="${j}"></i>`).join('')}</div>`
    : '';
  const css = rule(`${ctx.sel} .bcs`, {
    perspective: px(round(Math.max(ctx.width, ctx.height) * 2.5)),
    color: safeColor(String(p.navColor), '#111'),
  }) + '\n' + navCss(p, ctx.sel, NAV_BCS);
  return { html: `<div class="bcs${backup ? ' bcs-still' : ''}" data-n="${n}">${html}${nav}${dots}</div>`, css };
}

const STYLES =
  '.bcs{position:relative;width:100%;height:100%;overflow:hidden}.bcs-l{position:absolute;overflow:hidden}' +
  '.bcs-c{position:absolute;inset:0;opacity:0;backface-visibility:hidden;-webkit-backface-visibility:hidden}' +
  '.bcs-c.bcs-on{opacity:1;z-index:2}' +
  '.bcs-c img{display:block;width:100%;height:100%;-webkit-user-drag:none;user-select:none}' +
  '.bcs-t{display:flex;width:100%;height:100%;line-height:1.1;overflow-wrap:break-word}' +
  '@media (prefers-reduced-motion:reduce){.bcs-c{transition:none!important}}' +
  '.bcs-nav{position:absolute;top:50%;z-index:300;width:28px;height:28px;margin-top:-14px;padding:0;border:0;border-radius:50%;' +
  'background:rgba(255,255,255,.8);color:inherit;font:700 18px/28px Arial,sans-serif;cursor:pointer}.bcs-prev{left:6px}.bcs-next{right:6px}' +
  '.bcs-dots{position:absolute;left:0;right:0;bottom:6px;z-index:300;display:flex;justify-content:center;gap:6px}' +
  '.bcs-dot{width:7px;height:7px;border-radius:50%;background:currentColor;opacity:.35;cursor:pointer}.bcs-dot.bcs-cur{opacity:1}' +
  THREE_CSS;

const RUNTIME = String.raw`bannr.define('carouselset', function (el, p) {
  var root = el.querySelector('.bcs');
  if (!root) return null;
  var n = Number(root.getAttribute('data-n')) || 0;
  if (n < 1) return null;
  var dots = root.querySelectorAll('.bcs-dot'), ls = root.querySelectorAll('.bcs-l'), L = [], q0;
  for (q0 = 0; q0 < ls.length; q0++) {
    L.push({
      fx: ls[q0].getAttribute('data-fx') || 'fade',
      d: Math.max(0, Number(ls[q0].getAttribute('data-d')) || 0),
      t: Math.max(0.05, Number(ls[q0].getAttribute('data-t')) || 0.5),
      cells: ls[q0].querySelectorAll('.bcs-c'), last: []
    });
  }
  var loop = !!p.loop && n > 2;
  var every = Math.max(1, Number(p.interval) || 4) * 1000;
  var stopAfter = Math.min(30, Math.max(1, Number(p.autoStop) || 15)) * 1000;
  var pos = 0, p0 = 0, w = 1, snap = false, cur = -1, dragging = false, started = false, idle = 0, t = 0, played = 0, downT = null, seen = {}, seenN = 0;
  el.style.touchAction = 'pan-y';
  var TR = ${TRANSITION_JS};
  function r(v) { return Math.round(v * 1000) / 1000; }
  function offset(i) { var o = i - pos; return loop ? (((o + n / 2) % n) + n) % n - n / 2 : o; }
  // The Carousel's own transitions. The four slide directions are its "slide", reversed or turned vertical.
  var SLIDES = { 'slide-left': 1, 'slide-right': -1, 'slide-up': 1, 'slide-down': -1 };
  var OWN = { fade: 1, pop: 1, windmill: 1, card: 1, flip: 1 };
  function place(fx, o) {
    var a = Math.min(1, Math.abs(o)), op = r(Math.max(0, 1 - a)), q;
    if (SLIDES[fx]) {
      q = TR('slide', o * SLIDES[fx]);
      return fx === 'slide-up' || fx === 'slide-down' ? [String(q[0]).replace('translateX(', 'translateY('), q[1], q[2]] : q;
    }
    if (OWN[fx]) return TR(fx, o);
    // No Carousel version: the same idea, old content out, new content in, reversed when going back.
    if (fx === 'zoom') return ['scale(' + r(o > 0 ? 1 - 0.8 * a : 1 + 0.6 * a) + ')', op];
    if (fx === 'grow') return ['scale(' + r(o > 0 ? 1 - 0.5 * a : 1 + 0.5 * a) + ')', op];
    if (fx === 'shrink') return ['scale(' + r(o > 0 ? 1 + 0.5 * a : 1 - 0.5 * a) + ')', op];
    if (fx === 'blur') return ['none', op, 0, 'blur(' + r(12 * a) + 'px)'];
    return ['none', a < 0.5 ? 1 : 0];
  }
  function draw(anim) {
    for (var j = 0; j < L.length; j++) {
      var ly = L[j];
      for (var i = 0; i < ly.cells.length; i++) {
        var c = ly.cells[i], s = c.style, o = offset(Number(c.getAttribute('data-s'))), q = place(ly.fx, o);
        var jump = ly.last[i] !== undefined && Math.abs(o - ly.last[i]) > n / 2, d = (snap ? 0 : ly.d) + 's', e = ly.t + 's ';
        s.transition = !anim || jump || bannr.reducedMotion ? 'none'
          : ly.fx === 'none' ? 'opacity 0s linear ' + d
          : 'transform ' + e + (ly.fx === 'pop' ? 'cubic-bezier(.34,1.56,.64,1) ' : 'cubic-bezier(.22,1,.36,1) ') + d +
            ',opacity ' + e + 'ease ' + d + ',filter ' + e + 'ease ' + d;
        s.transform = q[0]; s.opacity = String(q[1]); s.filter = q[3] || '';
        s.zIndex = ly.fx === 'card' ? String(q[2]) : Math.abs(o) < 0.5 ? '2' : '1';
        ly.last[i] = o;
      }
    }
  }
  function idx() { return ((Math.round(pos) % n) + n) % n; }
  function mark(c, user) {
    for (var j = 0; j < L.length; j++) {
      for (var i = 0; i < L[j].cells.length; i++) {
        var cell = L[j].cells[i];
        if (Number(cell.getAttribute('data-s')) === c) cell.classList.add('bcs-on'); else cell.classList.remove('bcs-on');
      }
    }
    for (var k = 0; k < dots.length; k++) { if (k === c) dots[k].classList.add('bcs-cur'); else dots[k].classList.remove('bcs-cur'); }
    if (cur >= 0 && user) bannr.track('slide_change');
    cur = c;
    if (!seen[c]) { seen[c] = 1; seenN++; if (seenN === n) bannr.track('carousel_complete'); }
  }
  // Every layer changes at the same moment; each moves with its own transition, length and delay.
  function go(k, user) {
    pos = loop ? k : Math.max(0, Math.min(n - 1, k));
    draw(true);
    if (idx() !== cur) mark(idx(), user);
  }
  function touch() { if (!started) { started = true; bannr.track('interaction_start'); } idle = 4000; t = 0; }
  var stopHint = p.hint ? bannr.hint(root, 1500) : function () {};
  var lp = bannr.loop(function (dt) {
    if (dragging) return;
    if (idle > 0) { idle -= dt; return; }
    played += dt;
    if (played > stopAfter) { lp.stop(); return; }
    t += dt;
    if (t >= every) { t = 0; go(!loop && cur >= n - 1 ? 0 : Math.round(pos) + 1, false); }
  });
  function down(e) { downT = e.target || null; }
  el.addEventListener('pointerdown', down);
  draw(false); // the first slide does not animate in
  mark(0, false);
  if (p.autoAdvance && !bannr.reducedMotion && n > 1) lp.start();
  var off = bannr.gesture(el, {
    start: function () { stopHint(); },
    // Like the Carousel: every layer follows the finger with its own transition.
    move: function (g) {
      if (!dragging) { dragging = true; p0 = pos; w = el.offsetWidth || 1; touch(); }
      pos = p0 - (g.dx || 0) / w;
      if (!loop) pos = Math.max(-0.3, Math.min(n - 0.7, pos));
      draw(false);
    },
    // Letting go snaps like the Carousel: a flick moves on, otherwise the nearest slide. No layer delays here.
    end: function (g) {
      dragging = false; touch();
      var v = g.vx || 0;
      snap = true;
      go(v < -0.3 ? Math.ceil(pos) : v > 0.3 ? Math.floor(pos) : Math.round(pos), true);
      snap = false;
    },
    tap: function () {
      var b = downT && downT.closest ? downT.closest('[data-nav],[data-i]') : null;
      if (!b) return false;
      touch();
      var nav = b.getAttribute('data-nav');
      if (nav) go(Math.round(pos) + (nav === 'next' ? 1 : -1), true);
      else go(Math.round(pos) + (Number(b.getAttribute('data-i')) || 0) - idx(), true);
      return true;
    }
  }, { tapToExit: p.tapToExit !== false });
  return { destroy: function () { lp.stop(); off(); stopHint(); el.removeEventListener('pointerdown', down); } };
});`;

type Issue = { ruleId: string; level: 'error' | 'warning'; message: string };

export const carouselset: ComponentDefinition = {
  type: 'carouselset',
  version: 1,
  label: 'Carousel Set',
  category: 'carousel',
  description: 'A multi-level carousel: up to 4 stacked layers, each its own carousel across every slide, with its own transition.',
  icon: '▤',
  defaultSize: { width: 300, height: 250 },
  minSize: { width: 120, height: 90 },
  recommendedSizes: ['480x480', '300x250', '300x600', '970x250'],
  settingsSchema: SCHEMA,
  upgradeProps: upgradeSetProps,
  editor: 'layered-slides',
  linkItem: 'Slide',
  itemUrls: (p) => itemsOf(p.slides).map((s) => String(s.url ?? '')),
  slots: [],
  capturesPointer: true,
  emits: ['interaction_start', 'slide_change', 'carousel_complete'],
  weightBudgetKB: 12,
  styles: STYLES,
  render: (p, _s, ctx) => output(p, ctx, false),
  runtime: RUNTIME,
  backupState: (p, _s, ctx) => output(p, ctx, true),
  validate: (p) => {
    const out: Issue[] = [];
    const layers = itemsOf(p.layers);
    itemsOf(p.slides).forEach((s, i) => {
      const content = itemsOf(s.content);
      layers.forEach((l, j) => {
        if (l.kind === 'image' && !String(content[j]?.image ?? '')) {
          out.push({
            ruleId: 'carouselset-image', level: 'error',
            message: `Carousel Set: slide ${i + 1}, layer ${j + 1} has no image. Upload one, or click Empty to leave it blank.`,
          });
        }
      });
    });
    return out;
  },
};
