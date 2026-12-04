import { fontStack, px, round, rule, safeColor } from '@/renderer/css';
import { escapeHtml, escapeText } from '@/renderer/escape';
import { HINT_FIELD, TAP_FIELD, THREE_CSS, faceContent } from '../three';
import { NAV_BCS, NAV_FIELDS, navCss } from '../nav';
import type { ComponentDefinition, ComponentRenderCtx, ResolvedItem, ResolvedProps, SettingsSchema } from '../types';

/**
 * CAROUSEL SET: a multi-level carousel. Each layer (up to 4) is its own carousel track across all slides (2–6),
 * stacked on top of each other. A layer's type, look, position and transition are set once; each slide only
 * holds that layer's content (an image or a text). All layers change slide at the same moment; a layer's
 * delay offsets its own transition. The old content plays out while the new content plays in.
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
  effect: { type: 'select', label: 'Transition', default: 'fade', options: FX, help: 'How this layer changes from slide to slide.' },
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
    const style = `left:${x}%;top:${y}%;width:${w}%;height:${h}%;z-index:${j + 1};` +
      `--d:${round(Math.max(0, Number(l.delay)), 2)}s;--t:${round(Math.max(0.05, Number(l.duration)), 2)}s`;
    const cells = slides.map((s, i) => {
      const c: ResolvedItem = itemsOf(s.content)[j] ?? {};
      return `<div class="bcs-c${i === show ? ' bcs-on' : ''}" data-s="${i}">${renderContent(l, c, ctx, asset, i * 4 + j)}</div>`;
    }).join('');
    return `<div class="bcs-l" data-l="${j}" data-fx="${escapeHtml(String(l.effect))}" style="${escapeHtml(style)}">${cells}</div>`;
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

/** [effect, how new content comes in (from), how old content goes out (to)]. */
const KEYFRAMES: ReadonlyArray<readonly [string, string, string]> = [
  ['none', 'opacity:0', 'opacity:0'],
  ['fade', 'opacity:0', 'opacity:0'],
  ['slide-left', 'opacity:0;transform:translateX(40%)', 'opacity:0;transform:translateX(-40%)'],
  ['slide-right', 'opacity:0;transform:translateX(-40%)', 'opacity:0;transform:translateX(40%)'],
  ['slide-up', 'opacity:0;transform:translateY(40%)', 'opacity:0;transform:translateY(-40%)'],
  ['slide-down', 'opacity:0;transform:translateY(-40%)', 'opacity:0;transform:translateY(40%)'],
  ['zoom', 'opacity:0;transform:scale(.2)', 'opacity:0;transform:scale(1.6)'],
  ['grow', 'opacity:0;transform:scale(.5)', 'opacity:0;transform:scale(1.5)'],
  ['shrink', 'opacity:0;transform:scale(1.5)', 'opacity:0;transform:scale(.5)'],
  ['blur', 'opacity:0;filter:blur(12px)', 'opacity:0;filter:blur(12px)'],
  ['pop', 'opacity:0;transform:scale(.3)}60%{opacity:1;transform:scale(1.08)', 'opacity:0;transform:scale(.3)'],
  ['windmill', 'opacity:0;transform:translateY(150%) rotate(-45deg) translateY(-150%)', 'opacity:0;transform:translateY(150%) rotate(45deg) translateY(-150%)'],
  ['card', 'opacity:0;transform:translateX(60%) scale(.85)', 'opacity:0;transform:translateX(-60%) scale(.85)'],
  ['flip', 'opacity:0;transform:perspective(600px) rotateY(90deg)', 'opacity:0;transform:perspective(600px) rotateY(-90deg)'],
];

const STYLES =
  '.bcs{position:relative;width:100%;height:100%;overflow:hidden}.bcs-l{position:absolute;overflow:hidden}' +
  '.bcs-c{position:absolute;inset:0;opacity:0}.bcs-c.bcs-on{opacity:1;z-index:1}.bcs-anim .bcs-c.bcs-out{opacity:1;z-index:0}' +
  '.bcs-c img{display:block;width:100%;height:100%;-webkit-user-drag:none;user-select:none}' +
  '.bcs-t{display:flex;width:100%;height:100%;line-height:1.1;overflow-wrap:break-word}' +
  '.bcs-anim .bcs-c.bcs-on,.bcs-anim .bcs-c.bcs-out{animation-duration:var(--t);animation-delay:var(--d);animation-fill-mode:both;animation-timing-function:cubic-bezier(.22,1,.36,1)}' +
  KEYFRAMES.map(([k, from, to]) => `@keyframes bcs-${k}{from{${from}}}@keyframes bcs-${k}-out{to{${to}}}` +
    `.bcs-anim .bcs-l[data-fx="${k}"]>.bcs-on{animation-name:bcs-${k}}.bcs-anim .bcs-l[data-fx="${k}"]>.bcs-out{animation-name:bcs-${k}-out}`).join('') +
  '.bcs-anim .bcs-l[data-fx="none"]>.bcs-c{animation-duration:.01s;animation-timing-function:steps(1,end)}' +
  '.bcs-still .bcs-c{animation:none!important}.bcs-still .bcs-c.bcs-out{opacity:0}' +
  '@media (prefers-reduced-motion:reduce){.bcs-c{animation:none!important}.bcs-c.bcs-out{opacity:0}}' +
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
  var cells = root.querySelectorAll('.bcs-c'), dots = root.querySelectorAll('.bcs-dot');
  var loop = !!p.loop && n > 2;
  var every = Math.max(1, Number(p.interval) || 4) * 1000;
  var stopAfter = Math.min(30, Math.max(1, Number(p.autoStop) || 15)) * 1000;
  var cur = -1, dragging = false, started = false, idle = 0, t = 0, played = 0, dx = 0, downT = null, seen = {}, seenN = 0;
  el.style.touchAction = 'pan-y';
  // Every layer changes slide at the same moment: its new content plays in, its old content plays out.
  function show(c, user) {
    if (c === cur) return;
    var prev = cur, i, s;
    for (i = 0; i < cells.length; i++) { cells[i].classList.remove('bcs-on'); cells[i].classList.remove('bcs-out'); }
    if (prev >= 0) root.classList.add('bcs-anim'); // only slide changes animate, never the first slide
    void root.offsetWidth;
    for (i = 0; i < cells.length; i++) {
      s = Number(cells[i].getAttribute('data-s'));
      if (s === c) cells[i].classList.add('bcs-on');
      else if (s === prev) cells[i].classList.add('bcs-out');
    }
    for (i = 0; i < dots.length; i++) { if (i === c) dots[i].classList.add('bcs-cur'); else dots[i].classList.remove('bcs-cur'); }
    if (prev >= 0 && user) bannr.track('slide_change');
    cur = c;
    if (!seen[c]) { seen[c] = 1; seenN++; if (seenN === n) bannr.track('carousel_complete'); }
  }
  function go(k, user) { show(loop ? ((k % n) + n) % n : Math.max(0, Math.min(n - 1, k)), user); }
  function touch() { if (!started) { started = true; bannr.track('interaction_start'); } idle = 4000; t = 0; }
  var stopHint = p.hint ? bannr.hint(root, 1500) : function () {};
  var lp = bannr.loop(function (dt) {
    if (dragging) return;
    if (idle > 0) { idle -= dt; return; }
    played += dt;
    if (played > stopAfter) { lp.stop(); return; }
    t += dt;
    if (t >= every) { t = 0; go(!loop && cur >= n - 1 ? 0 : cur + 1, false); }
  });
  function down(e) { downT = e.target || null; }
  el.addEventListener('pointerdown', down);
  show(0, false);
  if (p.autoAdvance && !bannr.reducedMotion && n > 1) lp.start();
  var off = bannr.gesture(el, {
    start: function () { stopHint(); },
    move: function (g) { if (!dragging) { dragging = true; touch(); } dx = g.dx || 0; },
    end: function (g) {
      dragging = false; touch();
      var v = g.vx || 0, w = el.offsetWidth || 1, d = dx;
      dx = 0;
      if (d < -w * 0.15 || v < -0.3) go(cur + 1, true);
      else if (d > w * 0.15 || v > 0.3) go(cur - 1, true);
    },
    tap: function () {
      var b = downT && downT.closest ? downT.closest('[data-nav],[data-i]') : null;
      if (!b) return false;
      touch();
      var nav = b.getAttribute('data-nav');
      if (nav) go(cur + (nav === 'next' ? 1 : -1), true);
      else go(Number(b.getAttribute('data-i')) || 0, true);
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
