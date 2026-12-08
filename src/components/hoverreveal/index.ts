import { FINISH_FIELDS } from '../finish';
import { px, round, rule, safeColor } from '@/renderer/css';
import { escapeHtml, escapeText } from '@/renderer/escape';
import { HINT_FIELD, THREE_CSS, faceContent } from '../three';
import type { ComponentDefinition, ComponentRenderCtx, ResolvedProps, ResolvedSlots, SettingsSchema } from '../types';

/**
 * HOVER REVEAL: cards revealed on hover (mouse) or tap (touch). When every image is revealed (or after
 * End anyway after), the whole component fades or slides away and clicks go through to the banner underneath.
 * Card backs: a colour, text, and one optional image spread across all cards or shown on each.
 */
const END = { key: 'endAnim', is: ['fade', 'left', 'right', 'up', 'down'] } as const;
const TEXT = { key: 'coverTextOn', is: ['true'] } as const;

const SCHEMA: SettingsSchema = {
  cols: { type: 'number', label: 'Columns', default: 2, min: 1, max: 4, step: 1 },
  gap: { type: 'number', label: 'Gap', default: 6, min: 0, max: 40, suffix: 'px' },
  tileRadius: { type: 'number', label: 'Card corners', default: 6, min: 0, max: 60, suffix: 'px' },
  coverColor: { type: 'color', label: 'Card back colour', default: '#111111' },
  coverTextOn: { type: 'toggle', label: 'Card back text', default: true, row: 'text', help: 'Text on every card back, on top of the card back image.' },
  coverText: { type: 'text', label: 'Text on the card backs', default: '?', maxLength: 12, when: TEXT },
  coverTextColor: { type: 'color', label: 'Card back text colour', default: '#ffffff', when: TEXT },
  coverLayout: {
    type: 'select', label: 'Card back image layout', default: 'spread',
    options: [['spread', 'One image across all cards'], ['repeat', 'The whole image on every card']],
    help: 'For the Card back image (one image for all cards).',
  },
  coverFit: { type: 'select', label: 'Card back image fit', default: 'cover', options: [['cover', 'Cover'], ['contain', 'Contain']] },
  revealAnim: {
    type: 'select', label: 'Reveal effect', default: 'fade', options: [['fade', 'Fade'], ['zoom', 'Zoom out'], ['flip', 'Flip']],
    help: 'Flip: each card turns over in 3D to show its image.',
  },
  fit: { type: 'select', label: 'Image fit', default: 'cover', options: [['cover', 'Cover'], ['contain', 'Contain']] },
  endAnim: {
    type: 'select', label: 'End animation', default: 'fade', row: 'timing',
    options: [
      ['fade', 'Fade out'], ['left', 'Slide out to the left'], ['right', 'Slide out to the right'],
      ['up', 'Slide out upwards'], ['down', 'Slide out downwards'], ['none', 'None (it stays)'],
    ],
    help: 'When every image is revealed, the component goes away and the banner underneath shows. Clicks then go to the landing page.',
  },
  endDelay: { type: 'number', label: 'Wait after the last reveal', default: 1.2, min: 0, max: 5, step: 0.1, suffix: 's', when: END, row: 'timing' },
  endLength: { type: 'number', label: 'End animation duration', default: 0.6, min: 0.2, max: 3, step: 0.1, suffix: 's', when: END, row: 'timing' },
  timeout: {
    type: 'number', label: 'End anyway after', default: 15, min: 0, max: 30, suffix: 's', when: END, row: 'timing',
    help: 'Ends even if not every image was revealed. 0 = only when every image is revealed.',
  },
  backupShows: {
    type: 'select', label: 'Backup image shows', default: 'revealed',
    options: [['revealed', 'All images revealed'], ['covered', 'The card backs']],
  },
  ...HINT_FIELD,
  ...FINISH_FIELDS,
  tapToExit: {
    type: 'toggle', label: 'Tap on a revealed image opens landing page', default: true,
    help: 'On phones, the first tap on a card reveals it.',
  },
};

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));

function output(p: ResolvedProps, slots: ResolvedSlots, ctx: ComponentRenderCtx, backup: boolean) {
  const imgs = (slots.images ?? []).filter((s) => s.kind === 'image');
  const n = imgs.length > 0 ? imgs.length : 4;
  const cols = Math.max(1, Math.min(4, Math.round(Number(p.cols))));
  const rows = Math.ceil(n / cols);
  const open = backup && p.backupShows !== 'covered';
  const g = clamp(Number(p.gap), 0, 40);
  // Card size and position inside the grid (padding = gap), so one card back image can run across all cards.
  const tw = (ctx.width - g * (cols + 1)) / cols;
  const th = (ctx.height - g * (rows + 1)) / rows;
  const back = (slots.cover ?? []).find((s) => s.kind === 'image');
  const cfit = p.coverFit === 'contain' ? 'contain' : 'cover';
  const backImg = (i: number): string => {
    if (!back || back.kind !== 'image') return '';
    const pos = p.coverLayout === 'repeat'
      ? 'left:0;top:0;width:100%;height:100%'
      : `left:${round(-(g + (i % cols) * (tw + g)))}px;top:${round(-(g + Math.floor(i / cols) * (th + g)))}px;` +
        `width:${round(ctx.width)}px;height:${round(ctx.height)}px`;
    return `<img class="bhr-ci" src="${escapeHtml(back.src)}" alt="" draggable="false" style="${pos};object-fit:${cfit}">`;
  };
  const text = p.coverTextOn === false ? '' : String(p.coverText).trim();
  const label = text ? `<span>${escapeText(text)}</span>` : '';
  const tiles = Array.from({ length: n }, (_, i) =>
    `<div class="bhr-t${open ? ' bhr-on' : ''}" data-t="${i}"><div class="bhr-img">${faceContent(imgs[i], String(p.fit), i, String(i + 1))}</div>` +
    `<div class="bhr-cov">${backImg(i)}${label}</div></div>`).join('');
  const end = ['fade', 'left', 'right', 'up', 'down', 'none'].includes(String(p.endAnim)) ? String(p.endAnim) : 'fade';
  const len = round(clamp(Number(p.endLength), 0.2, 3), 2);
  const sel = ctx.sel;
  const css = [
    rule(`${sel} .bhr-grid`, { 'grid-template-columns': `repeat(${cols},1fr)`, 'grid-template-rows': `repeat(${rows},1fr)`, gap: px(g), padding: px(g) }),
    rule(`${sel} .bhr-t`, { 'border-radius': px(clamp(Number(p.tileRadius), 0, 60)) }),
    rule(`${sel} .bhr-cov`, {
      background: safeColor(String(p.coverColor), '#111'), color: safeColor(String(p.coverTextColor), '#fff'),
      'font-size': px(round(Math.min(ctx.width / cols, ctx.height / rows) * 0.35, 1)),
    }),
  ].join('\n');
  return {
    html: `<div class="bhr" data-anim="${escapeHtml(String(p.revealAnim))}" data-end="${escapeHtml(end)}" style="--bhd:${len}s">` +
      `<div class="bhr-grid">${tiles}</div></div>`,
    css,
  };
}

const RUNTIME = String.raw`bannr.define('hoverreveal', function (el, p) {
  var root = el.querySelector('.bhr');
  if (!root) return null;
  var tiles = root.querySelectorAll('.bhr-t'), n = tiles.length;
  if (!n) return null;
  var on = {}, count = 0, started = false, ended = false, t = 0, wait = -1, downT = null;
  var ends = String(p.endAnim || 'fade') !== 'none';
  var limit = Math.min(30, Math.max(0, Number(p.timeout) || 0)) * 1000, delay = Math.max(0, Number(p.endDelay) || 0) * 1000;
  el.style.touchAction = 'pan-y';
  function near(e, sel) { return e && e.closest ? e.closest(sel) : null; }
  // The end: the component fades or slides away (.bhr-gone, CSS) and lets clicks through to the banner.
  function finish() {
    if (ended) return;
    ended = true; lp.stop();
    el.style.pointerEvents = 'none';
    root.classList.add('bhr-gone');
    bannr.track('end');
    if (bannr.finish) bannr.finish(p);
  }
  function reveal(tile) {
    var i = tile.getAttribute('data-t');
    if (on[i]) return false;
    on[i] = 1; count++;
    tile.classList.add('bhr-on');
    if (!started) { started = true; bannr.track('interaction_start'); }
    bannr.track('reveal');
    if (count >= n) { bannr.track('reveal_all'); if (ends) { wait = delay; lp.start(); } else if (bannr.finish) bannr.finish(p); }
    return true;
  }
  var lp = bannr.loop(function (dt) {
    if (ended) { lp.stop(); return; }
    if (wait >= 0) { wait -= dt; if (wait <= 0) finish(); return; }
    if (limit > 0) { t += dt; if (t >= limit) finish(); } else lp.stop();
  });
  if (ends) lp.start();
  function hover(e) { if (e.pointerType !== 'mouse' || ended) return; var tl = near(e.target, '[data-t]'); if (tl) reveal(tl); }
  function down(e) { downT = e.target || null; }
  el.addEventListener('pointermove', hover);
  el.addEventListener('pointerdown', down);
  var stopHint = p.hint ? bannr.hint(root, 1500) : function () {};
  var off = bannr.gesture(el, {
    start: function () { stopHint(); },
    tap: function () {
      if (ended) return false;
      var tl = near(downT, '[data-t]');
      return !!(tl && reveal(tl));
    }
  }, { tapToExit: p.tapToExit !== false });
  return { destroy: function () {
    lp.stop(); off(); stopHint();
    el.removeEventListener('pointermove', hover);
    el.removeEventListener('pointerdown', down);
  } };
});`;

export const hoverreveal: ComponentDefinition = {
  type: 'hoverreveal',
  version: 1,
  label: 'Hover Reveal',
  category: 'reveal',
  description: 'Hidden images revealed on hover (or tap on phones); when all are revealed, the component fades or slides away.',
  icon: '▦',
  defaultSize: { width: 300, height: 250 },
  minSize: { width: 120, height: 100 },
  recommendedSizes: ['480x480', '300x250', '300x600', '970x250'],
  settingsSchema: SCHEMA,
  slots: [
    { name: 'images', label: 'Images to reveal', kind: 'image', required: true, min: 2, max: 6 },
    { name: 'cover', label: 'Card back image', kind: 'image', max: 1 },
  ],
  capturesPointer: true,
  emits: ['interaction_start', 'reveal', 'reveal_all', 'end'],
  weightBudgetKB: 7,
  styles:
    '.bhr{position:relative;width:100%;height:100%;overflow:hidden;' +
    'transition:opacity var(--bhd,.6s) ease,transform var(--bhd,.6s) cubic-bezier(.55,0,.45,1)}' +
    '.bhr-grid{position:absolute;inset:0;display:grid;box-sizing:border-box}' +
    '.bhr-t{position:relative;overflow:hidden;cursor:pointer}.bhr-img,.bhr-cov{position:absolute;inset:0}' +
    '.bhr img{display:block;width:100%;height:100%;-webkit-user-drag:none;user-select:none}' +
    '.bhr-ci{position:absolute;max-width:none}.bhr-cov span{position:relative}' +
    '.bhr-cov{display:grid;place-items:center;overflow:hidden;font-weight:900;font-family:Arial,sans-serif;transition:opacity .4s ease,transform .4s ease}' +
    '.bhr-on .bhr-cov{opacity:0;pointer-events:none}.bhr[data-anim="zoom"] .bhr-on .bhr-cov{transform:scale(1.4)}' +
    // Flip: the card back turns away and the image turns in from behind. The faces round their own corners,
    // so the card is not clipped by its box while it turns.
    '.bhr[data-anim="flip"] .bhr-t{perspective:800px;overflow:visible}' +
    '.bhr[data-anim="flip"] .bhr-img,.bhr[data-anim="flip"] .bhr-cov{border-radius:inherit;overflow:hidden;' +
    'backface-visibility:hidden;-webkit-backface-visibility:hidden;transition:transform .6s cubic-bezier(.3,.7,.3,1)}' +
    '.bhr[data-anim="flip"] .bhr-img{transform:rotateY(180deg)}.bhr[data-anim="flip"] .bhr-on .bhr-img{transform:rotateY(0deg)}' +
    '.bhr[data-anim="flip"] .bhr-on .bhr-cov{opacity:1;transform:rotateY(-180deg)}' +
    '@media (prefers-reduced-motion:reduce){.bhr[data-anim="flip"] .bhr-img,.bhr[data-anim="flip"] .bhr-cov{transition:none}}' +
    '.bhr-gone{pointer-events:none}.bhr-gone[data-end="fade"]{opacity:0}' +
    '.bhr-gone[data-end="left"]{transform:translateX(-100%)}.bhr-gone[data-end="right"]{transform:translateX(100%)}' +
    '.bhr-gone[data-end="up"]{transform:translateY(-100%)}.bhr-gone[data-end="down"]{transform:translateY(100%)}' +
    '@media (prefers-reduced-motion:reduce){.bhr{transition:none}}' + THREE_CSS,
  render: (p, s, ctx) => output(p, s, ctx, false),
  runtime: RUNTIME,
  backupState: (p, s, ctx) => output(p, s, ctx, true),
};
