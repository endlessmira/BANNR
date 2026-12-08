import { FINISH_FIELDS } from '../finish';
import { round, rule, safeColor } from '@/renderer/css';
import { escapeHtml, escapeText } from '@/renderer/escape';
import { HINT_FIELD, TAP_FIELD, THREE_CSS, faceContent } from '../three';
import type { ComponentDefinition, ComponentRenderCtx, ResolvedProps, ResolvedSlots, SettingsSchema } from '../types';

/**
 * CARD SWIPE: swipe product cards right (like) or left (dislike), or use the buttons. After the last card the
 * buttons fade out or slide down, and a tap opens the landing page. Buttons: size, shape, and an optional image
 * each (the image replaces the whole button).
 */
const r3 = (v: number): number => Math.round(v * 1000) / 1000;
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));

/** Position of a card o places below the top of the stack. The runtime uses the same formula. */
export function placeCard(o: number): { t: string; op: number; z: number } {
  return { t: `translateY(${r3(o * 4)}%) scale(${r3(Math.max(0.5, 1 - o * 0.05))})`, op: o > 2 ? 0 : 1, z: 100 - o };
}

const SHOW = { key: 'showButtons', is: ['true'] } as const;
const LEAVES = { key: 'buttonsEnd', is: ['fade', 'slide'] } as const;
const SHAPES = ['circle', 'rounded', 'square', 'pill'];

const SCHEMA: SettingsSchema = {
  likeLabel: { type: 'text', label: 'Like label', default: 'LIKE', maxLength: 16 },
  dislikeLabel: { type: 'text', label: 'Dislike label', default: 'NOPE', maxLength: 16 },
  likeColor: { type: 'color', label: 'Like colour', default: '#16a34a', help: 'The stamp on the card, and the Like button without an image.' },
  dislikeColor: { type: 'color', label: 'Dislike colour', default: '#e5484d', help: 'The stamp on the card, and the Dislike button without an image.' },
  showButtons: { type: 'toggle', label: 'Like and dislike buttons', default: true },
  buttonSize: { type: 'number', label: 'Button size', default: 44, min: 24, max: 120, suffix: 'px', when: SHOW },
  buttonShape: {
    type: 'select', label: 'Button shape', default: 'circle', when: SHOW,
    options: [['circle', 'Circle'], ['rounded', 'Rounded square'], ['square', 'Square'], ['pill', 'Pill']],
    help: 'A button with its own image shows the image instead.',
  },
  buttonGap: {
    type: 'slider', label: 'Button distance', default: 20, min: 0, max: 100, step: 1, suffix: '%', when: SHOW,
    help: 'From the centre of one button to the centre of the other, in % of the component width.',
  },
  buttonsEnd: {
    type: 'select', label: 'Buttons after the last card', default: 'fade', when: SHOW,
    options: [['fade', 'Fade out'], ['slide', 'Slide down'], ['stay', 'Stay']],
  },
  buttonsEndLength: { type: 'number', label: 'Button exit duration', default: 0.4, min: 0.1, max: 2, step: 0.1, suffix: 's', when: LEAVES },
  cardScale: { type: 'slider', label: 'Card size', default: 78, min: 50, max: 100, step: 2, suffix: '%' },
  fit: { type: 'select', label: 'Image fit', default: 'cover', options: [['cover', 'Cover'], ['contain', 'Contain']] },
  ...HINT_FIELD,
  ...FINISH_FIELDS,
  ...TAP_FIELD,
};

function output(p: ResolvedProps, slots: ResolvedSlots, ctx: ComponentRenderCtx, backup: boolean) {
  const imgs = (slots.cards ?? []).filter((s) => s.kind === 'image');
  const n = imgs.length > 0 ? imgs.length : 4;
  const shown = backup ? 1 : n;
  const like = String(p.likeLabel);
  const nope = String(p.dislikeLabel);
  const cards: string[] = [];
  for (let i = 0; i < shown; i++) {
    const q = placeCard(i);
    cards.push(
      `<div class="bsw-c" data-c="${i}" style="transform:${q.t};opacity:${q.op};z-index:${q.z}">` +
      `${faceContent(imgs[i], String(p.fit), i, String(i + 1))}` +
      `<span class="bsw-st bsw-like">${escapeText(like)}</span><span class="bsw-st bsw-nope">${escapeText(nope)}</span></div>`,
    );
  }
  const size = clamp(Number(p.buttonSize), 24, 120);
  const shape = SHAPES.includes(String(p.buttonShape)) ? String(p.buttonShape) : 'circle';
  const leave = ['fade', 'slide', 'stay'].includes(String(p.buttonsEnd)) ? String(p.buttonsEnd) : 'fade';
  const imageOf = (name: string): string => {
    const s = (slots[name] ?? []).find((v) => v.kind === 'image');
    return s && s.kind === 'image' ? s.src : '';
  };
  const btn = (cls: string, vote: string, label: string, src: string, glyph: string): string =>
    `<button type="button" class="bsw-btn ${cls}${src ? ' bsw-img' : ''}" data-vote="${vote}" aria-label="${escapeHtml(label)}">` +
    `${src ? `<img src="${escapeHtml(src)}" alt="" draggable="false">` : glyph}</button>`;
  const btns = !backup && p.showButtons === true
    ? `<div class="bsw-btns" data-bs="${shape}">` +
      btn('bsw-no', 'dislike', nope, imageOf('dislikeImage'), '✕') + btn('bsw-yes', 'like', like, imageOf('likeImage'), '♥') + '</div>'
    : '';
  const sel = ctx.sel;
  const scale = Number(p.cardScale);
  const css = [
    // Lengths always with a unit (they are used inside calc()).
    rule(`${sel} .bsw`, { '--bsb': `${round(size)}px`, '--bse': `${round(clamp(Number(p.buttonsEndLength), 0.1, 2), 2)}s` }),
    rule(`${sel} .bsw-stack`, { bottom: btns ? `${round(ctx.height * 0.03 + size + 8)}px` : '0' }),
    // Button distance: centre to centre, in % of the component width; always at least 4 px between the buttons.
    rule(`${sel} .bsw-btns`, {
      gap: `${round(Math.max(4, (clamp(Number(p.buttonGap), 0, 100) / 100) * ctx.width - (shape === 'pill' ? size * 1.6 : size)))}px`,
    }),
    rule(`${sel} .bsw-c`, { width: `${scale}%`, height: `${scale}%` }),
    rule(`${sel} .bsw-like`, { color: safeColor(String(p.likeColor), '#16a34a') }),
    rule(`${sel} .bsw-nope`, { color: safeColor(String(p.dislikeColor), '#e5484d') }),
    rule(`${sel} .bsw-yes`, { background: safeColor(String(p.likeColor), '#16a34a') }),
    rule(`${sel} .bsw-no`, { background: safeColor(String(p.dislikeColor), '#e5484d') }),
  ].join('\n');
  return { html: `<div class="bsw" data-be="${leave}"><div class="bsw-stack">${cards.join('')}</div>${btns}</div>`, css };
}

const RUNTIME = String.raw`bannr.define('cardswipe', function (el, p) {
  var root = el.querySelector('.bsw');
  if (!root) return null;
  var cards = root.querySelectorAll('.bsw-c'), n = cards.length;
  if (!n) return null;
  var k = 0, dragging = false, started = false, w = 1, downT = null;
  el.style.touchAction = 'pan-y';
  function r(v) { return Math.round(v * 1000) / 1000; }
  function layout(anim) {
    for (var i = k; i < n; i++) {
      var o = i - k, s = cards[i].style;
      s.transition = anim ? 'transform .3s ease,opacity .3s ease' : 'none';
      s.transform = 'translateY(' + r(o * 4) + '%) scale(' + r(Math.max(0.5, 1 - o * 0.05)) + ')';
      s.opacity = o > 2 ? '0' : '1';
      s.zIndex = String(100 - o);
    }
  }
  function stamps(c, v) {
    var l = c.querySelector('.bsw-like'), d = c.querySelector('.bsw-nope');
    if (l) l.style.opacity = String(Math.max(0, v));
    if (d) d.style.opacity = String(Math.max(0, -v));
  }
  function first() { if (!started) { started = true; bannr.track('interaction_start'); } }
  function vote(dir) {
    if (k >= n) return;
    var c = cards[k];
    // Above every card (max 100) and below the buttons (150), so it stays on top while it flies away.
    c.style.zIndex = '140';
    c.style.transition = 'transform .35s ease-in,opacity .35s ease-in';
    c.style.transform = 'translateX(' + (dir * 150) + '%) rotate(' + (dir * 25) + 'deg)';
    c.style.opacity = '0';
    stamps(c, dir);
    bannr.track(dir > 0 ? 'like' : 'dislike');
    k++;
    layout(true);
    // The last card: the buttons fade out or slide down (CSS, .bsw-done); a tap then opens the landing page.
    if (k >= n) { root.classList.add('bsw-done'); bannr.track('swipe_complete'); if (bannr.finish) bannr.finish(p); }
  }
  var stopHint = p.hint ? bannr.hint(root, 1500) : function () {};
  function down(e) { downT = e.target || null; }
  el.addEventListener('pointerdown', down);
  layout(false);
  var off = bannr.gesture(el, {
    start: function () { stopHint(); },
    move: function (g) {
      if (k >= n) return;
      if (!dragging) { dragging = true; w = el.offsetWidth || 1; first(); }
      var c = cards[k];
      c.style.transition = 'none';
      c.style.transform = 'translateX(' + g.dx + 'px) rotate(' + r((g.dx / w) * 20) + 'deg)';
      stamps(c, Math.max(-1, Math.min(1, g.dx / (w * 0.3))));
    },
    end: function (g) {
      if (!dragging) return;
      dragging = false;
      if (k >= n) return;
      if (Math.abs(g.dx) > w * 0.3 || Math.abs(g.vx || 0) > 0.5) {
        var dir = Math.abs(g.dx) > w * 0.3 ? g.dx : g.vx;
        vote(dir > 0 ? 1 : -1);
      } else {
        stamps(cards[k], 0);
        layout(true);
      }
    },
    tap: function () {
      var b = downT && downT.closest ? downT.closest('[data-vote]') : null;
      if (!b) return false;
      if (k >= n) return true;
      first();
      vote(b.getAttribute('data-vote') === 'like' ? 1 : -1);
      return true;
    }
  }, { tapToExit: p.tapToExit !== false });
  return { destroy: function () { off(); stopHint(); el.removeEventListener('pointerdown', down); } };
});`;

export const cardswipe: ComponentDefinition = {
  type: 'cardswipe',
  version: 1,
  label: 'Card Swipe',
  category: 'carousel',
  description: 'Swipe product cards right to like or left to dislike. After the last card the buttons go away and a tap opens the landing page.',
  icon: '♥',
  defaultSize: { width: 300, height: 250 },
  minSize: { width: 160, height: 160 },
  recommendedSizes: ['480x480', '300x600', '320x480', '300x250'],
  settingsSchema: SCHEMA,
  slots: [
    { name: 'cards', label: 'Cards', kind: 'image', required: true, min: 2, max: 8 },
    { name: 'likeImage', label: 'Image for the Like button', kind: 'image', max: 1 },
    { name: 'dislikeImage', label: 'Image for the Dislike button', kind: 'image', max: 1 },
  ],
  capturesPointer: true,
  emits: ['interaction_start', 'like', 'dislike', 'swipe_complete'],
  weightBudgetKB: 8,
  styles:
    '.bsw{position:relative;width:100%;height:100%;overflow:hidden}.bsw-stack{position:absolute;inset:0}' +
    '.bsw-c{position:absolute;inset:0;margin:auto;overflow:hidden;border-radius:12px;background:#fff;' +
    'box-shadow:0 6px 18px rgba(0,0,0,.25);will-change:transform}' +
    '.bsw-c img{display:block;width:100%;height:100%;-webkit-user-drag:none;user-select:none}' +
    '.bsw-st{position:absolute;top:8%;padding:2px 10px;border:3px solid currentColor;border-radius:6px;' +
    'font:900 22px Arial,sans-serif;letter-spacing:.05em;opacity:0;pointer-events:none}' +
    '.bsw-like{left:8%;transform:rotate(-15deg)}.bsw-nope{right:8%;transform:rotate(15deg)}' +
    '.bsw-btns{position:absolute;left:0;right:0;bottom:3%;z-index:150;display:flex;justify-content:center;' +
    'transition:opacity var(--bse,.4s) ease,transform var(--bse,.4s) ease}' +
    '.bsw-btn{width:var(--bsb,44px);height:var(--bsb,44px);padding:0;border:0;border-radius:50%;overflow:hidden;color:#fff;' +
    'font:700 calc(var(--bsb,44px) * .45)/var(--bsb,44px) Arial,sans-serif;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,.25)}' +
    '.bsw-btns[data-bs="rounded"] .bsw-btn{border-radius:26%}.bsw-btns[data-bs="square"] .bsw-btn{border-radius:0}' +
    '.bsw-btns[data-bs="pill"] .bsw-btn{width:calc(var(--bsb,44px) * 1.6);border-radius:999px}' +
    '.bsw-btn.bsw-img{background:none!important;box-shadow:none;border-radius:0!important}' +
    '.bsw-btn img{display:block;width:100%;height:100%;object-fit:contain;pointer-events:none;-webkit-user-drag:none;user-select:none}' +
    '.bsw-done[data-be="fade"] .bsw-btns{opacity:0;pointer-events:none}' +
    '.bsw-done[data-be="slide"] .bsw-btns{transform:translateY(200%);pointer-events:none}' +
    '@media (prefers-reduced-motion:reduce){.bsw-btns{transition:none}}' + THREE_CSS,
  render: (p, s, ctx) => output(p, s, ctx, false),
  runtime: RUNTIME,
  backupState: (p, s, ctx) => output(p, s, ctx, true),
};
