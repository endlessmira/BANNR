import { FINISH_FIELDS } from '../finish';
import { px, round, rule, safeColor } from '@/renderer/css';
import { HINT_FIELD, TAP_FIELD, THREE_CSS, faceContent } from '../three';
import type { ComponentDefinition, ComponentRenderCtx, ResolvedProps, ResolvedSlots, SettingsSchema } from '../types';

/**
 * LENS REVEAL (type 'zoom', kept so saved projects still open): the top image has a round hole, the lens,
 * that follows the mouse or finger and shows the hidden image underneath. With an Empty layer as the hidden
 * image, the lens shows the banner layers under the component. Reveal time: the lens goes away and the hidden
 * image shows, a set time without interaction and / or a set time after the first interaction.
 * CSS variables on .bzm: --bzx / --bzy lens centre, --bzr lens radius now, --bzl lens radius when shown,
 * --bzs soft edge, --bzd reveal duration.
 */
const GLOW = { key: 'glow', is: ['true'] } as const;
const TIMED = { key: 'timedReveal', is: ['true'] } as const;
const IDLE = { key: 'revealIdle', is: ['on'] } as const;
const USE = { key: 'revealUse', is: ['on'] } as const;
const ON_OFF: ReadonlyArray<readonly [string, string]> = [['on', 'Reveal'], ['off', "Don't reveal"]];

const SCHEMA: SettingsSchema = {
  lensSize: { type: 'number', label: 'Lens size', default: 150, min: 40, max: 400, suffix: 'px', help: 'The diameter of the lens.' },
  softEdge: { type: 'number', label: 'Soft edge', default: 1, min: 0, max: 40, suffix: 'px', help: 'Fades the edge of the lens into the top image.' },
  borderColor: { type: 'color', label: 'Lens border colour', default: '#ffffff' },
  borderWidth: { type: 'number', label: 'Lens border width', default: 3, min: 0, max: 12, suffix: 'px' },
  // In the shadow row, so the Lens glow card sits right above Lens shadow.
  glow: { type: 'toggle', label: 'Lens glow', default: false, row: 'shadow', help: 'A soft light around the edge of the lens, inside and out.' },
  glowColor: { type: 'color', label: 'Glow colour', default: '#ffffff', when: GLOW },
  glowSize: { type: 'number', label: 'Glow size', default: 12, min: 2, max: 40, suffix: 'px', when: GLOW },
  shadow: { type: 'toggle', label: 'Lens shadow', default: true },
  fit: { type: 'select', label: 'Image fit', default: 'cover', options: [['cover', 'Cover'], ['contain', 'Contain']] },
  bgColor: { type: 'color', label: 'Background colour', default: 'transparent' },
  timedReveal: {
    type: 'toggle', label: 'Reveal time', default: false, row: 'timing',
    help: 'The lens goes away and the hidden image shows: a set time without interaction, and / or a set time after the first interaction.',
  },
  revealIdle: {
    type: 'select', label: 'Without interaction', default: 'on', options: ON_OFF, when: TIMED,
    help: 'If nobody touches or hovers the banner. An interaction cancels it.',
  },
  revealAfter: {
    type: 'number', label: 'Time without interaction', default: 5, min: 1, max: 30, step: 0.5, suffix: 's', when: IDLE,
    help: 'From the start of the banner.',
  },
  revealUse: {
    type: 'select', label: 'After interaction', default: 'on', options: ON_OFF, when: TIMED,
    help: 'Once someone has touched or hovered the banner.',
  },
  revealUseAfter: {
    type: 'number', label: 'Time after interaction', default: 3, min: 0.5, max: 30, step: 0.5, suffix: 's', when: USE,
    help: 'From the first touch or hover.',
  },
  revealStyle: {
    type: 'select', label: 'Reveal style', default: 'grow', when: TIMED,
    options: [['grow', 'The lens grows to fill the banner'], ['fade', 'The top image fades out']],
  },
  revealLength: { type: 'number', label: 'Reveal duration', default: 0.8, min: 0.2, max: 3, step: 0.1, suffix: 's', when: TIMED },
  backupShows: {
    type: 'select', label: 'Backup image shows', default: 'lens',
    options: [['lens', 'Top image with the lens in the centre'], ['top', 'Top image only'], ['hidden', 'Hidden image']],
  },
  ...HINT_FIELD,
  ...FINISH_FIELDS,
  ...TAP_FIELD,
};

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));

/** The lens box-shadow: the drop shadow, and the glow inside and outside the edge (like the 50:50 Glowing line). */
export function lensShadow(p: ResolvedProps): string | undefined {
  const g = clamp(Number(p.glowSize), 2, 40);
  const c = safeColor(String(p.glowColor), '#fff');
  const s = [
    p.shadow === true ? '0 6px 20px rgba(0,0,0,0.35)' : '',
    p.glow === true ? `0 0 ${px(g)} ${px(round(g / 4))} ${c},inset 0 0 ${px(g)} ${px(round(g / 4))} ${c}` : '',
  ].filter(Boolean).join(',');
  return s || undefined;
}

function output(p: ResolvedProps, slots: ResolvedSlots, ctx: ComponentRenderCtx, backup: boolean) {
  const fit = String(p.fit);
  const shows = String(p.backupShows);
  const top = !(backup && shows === 'hidden');
  const on = top && (!backup || shows === 'lens');
  const bw = clamp(Number(p.borderWidth), 0, 12);
  const html =
    `<div class="bzm${on ? ' bzm-on' : ''}" data-rs="${p.revealStyle === 'fade' ? 'fade' : 'grow'}" style="--bzx:50%;--bzy:50%">` +
    `<div class="bzm-base">${faceContent(slots.hidden?.[0], fit, 1, 'Hidden image')}</div>` +
    (top ? `<div class="bzm-top">${faceContent(slots.image?.[0], fit, 0, 'Top image')}</div><div class="bzm-lens" data-lens="1"></div>` : '') +
    '</div>';
  const css = [
    rule(`${ctx.sel} .bzm`, {
      background: safeColor(String(p.bgColor)),
      // Always with a unit: px(0) gives a bare 0, and calc(60px - 0) is invalid, which switched the whole mask off.
      '--bzl': `${round(clamp(Number(p.lensSize), 40, 400) / 2)}px`,
      '--bzs': `${round(clamp(Number(p.softEdge), 0, 40))}px`,
    }),
    rule(`${ctx.sel} .bzm-lens`, {
      border: bw > 0 ? `${px(bw)} solid ${safeColor(String(p.borderColor), '#fff')}` : undefined,
      'box-shadow': lensShadow(p),
    }),
  ].join('\n');
  return { html, css };
}

const MASK = 'radial-gradient(circle at var(--bzx,50%) var(--bzy,50%),transparent calc(var(--bzr) - var(--bzs,0px)),#000 var(--bzr))';

const STYLES =
  // Registered so the lens radius can animate (show / hide, and the "grow" reveal). Without it, it just jumps.
  '@property --bzr{syntax:"<length>";inherits:true;initial-value:0px}' +
  '.bzm{--bzr:0px;position:relative;width:100%;height:100%;overflow:hidden;transition:--bzr .2s ease}' +
  '.bzm.bzm-on{--bzr:var(--bzl,75px)}' +
  '.bzm-base,.bzm-top{position:absolute;inset:0}' +
  '.bzm img{display:block;width:100%;height:100%;-webkit-user-drag:none;user-select:none}' +
  `.bzm-top{-webkit-mask-image:${MASK};mask-image:${MASK}}` +
  '.bzm-lens{position:absolute;z-index:5;left:var(--bzx,50%);top:var(--bzy,50%);width:calc(var(--bzr) * 2);height:calc(var(--bzr) * 2);' +
  'transform:translate(-50%,-50%);border-radius:50%;box-sizing:border-box;pointer-events:none;opacity:0;transition:opacity .15s ease}' +
  '.bzm-on .bzm-lens{opacity:1}' +
  '.bzm-done .bzm-lens{opacity:0;transition:opacity var(--bzd,.8s) ease}' +
  '.bzm-done[data-rs="fade"] .bzm-top{opacity:0;transition:opacity var(--bzd,.8s) ease}' +
  THREE_CSS;

const RUNTIME = String.raw`bannr.define('zoom', function (el, p) {
  var root = el.querySelector('.bzm');
  if (!root) return null;
  var vis = false, started = false, done = false, idle = 0, downE = null, rt = 0, t0 = -1;
  var soft = Math.max(0, Number(p.softEdge) || 0);
  var timed = p.timedReveal === true;
  var idleOn = timed && p.revealIdle !== 'off', useOn = timed && p.revealUse !== 'off';
  var wait = Math.min(30, Math.max(1, Number(p.revealAfter) || 5)) * 1000;
  var useWait = Math.min(30, Math.max(0.5, Number(p.revealUseAfter) || 3)) * 1000;
  var len = bannr.reducedMotion ? 0 : Math.max(0, Number(p.revealLength) || 0.8);
  el.style.touchAction = 'pan-y';
  root.classList.remove('bzm-on');
  function at(e) {
    var r = el.getBoundingClientRect(), w = r.width || 1, h = r.height || 1;
    var x = Math.max(0, Math.min(w, e.clientX - r.left)), y = Math.max(0, Math.min(h, e.clientY - r.top));
    root.style.setProperty('--bzx', Math.round(x) + 'px');
    root.style.setProperty('--bzy', Math.round(y) + 'px');
  }
  function show(e) {
    if (done) return;
    at(e);
    interacted();
    if (vis) return;
    vis = true;
    root.classList.add('bzm-on');
    if (!started) { started = true; bannr.track('interaction_start'); }
    bannr.track('peek');
  }
  function hide() { if (vis && !done) { vis = false; root.classList.remove('bzm-on'); } }
  var lp = bannr.loop(function (dt) { idle -= dt; if (idle <= 0) { hide(); lp.stop(); } });
  function keep() { idle = 3000; lp.start(); }
  // Reveal: the lens grows over the whole banner (or the top image fades out).
  function reveal() {
    if (done) return;
    done = true; lp.stop(); rv.stop();
    var r = el.getBoundingClientRect(), w = r.width || el.offsetWidth || 0, h = r.height || el.offsetHeight || 0;
    root.style.setProperty('--bzd', len + 's');
    if (p.revealStyle !== 'fade') {
      root.style.transition = '--bzr ' + len + 's ease-in';
      root.style.setProperty('--bzr', Math.ceil(Math.sqrt(w * w + h * h) + soft) + 'px');
    }
    root.classList.add('bzm-done');
    bannr.track('reveal_complete');
    if (bannr.finish) bannr.finish(p);
  }
  // Reveal time: Without interaction counts from the start (until someone interacts);
  // After interaction counts from the first touch or hover.
  var rv = bannr.loop(function (dt) {
    rt += dt;
    if (t0 < 0 ? idleOn && rt >= wait : useOn && rt - t0 >= useWait) { rv.stop(); reveal(); }
  });
  if (idleOn) rv.start();
  function interacted() {
    if (t0 >= 0 || done) return;
    t0 = rt;
    if (useOn) rv.start(); else rv.stop();
  }
  function hover(e) { if (e.pointerType === 'mouse') show(e); }
  function leave(e) { if (e.pointerType === 'mouse') hide(); }
  function down(e) { downE = e; }
  el.addEventListener('pointermove', hover);
  el.addEventListener('pointerleave', leave);
  el.addEventListener('pointerdown', down);
  var stopHint = p.hint ? bannr.hint(root, 1500) : function () {};
  var off = bannr.gesture(el, {
    start: function () { stopHint(); interacted(); },
    move: function (g) { if (g.event.pointerType !== 'mouse') { show(g.event); keep(); } },
    tap: function () {
      if (!done && downE && downE.pointerType !== 'mouse' && !vis) { show(downE); keep(); return true; }
      return false;
    }
  }, { tapToExit: p.tapToExit !== false });
  return { destroy: function () {
    lp.stop(); rv.stop(); off(); stopHint();
    el.removeEventListener('pointermove', hover);
    el.removeEventListener('pointerleave', leave);
    el.removeEventListener('pointerdown', down);
  } };
});`;

export const zoom: ComponentDefinition = {
  type: 'zoom',
  version: 1,
  label: 'Lens Reveal',
  category: 'reveal',
  description: 'A round lens follows the mouse or finger and shows a hidden image under the top image. Use an Empty layer to show the banner underneath.',
  icon: '◉',
  defaultSize: { width: 300, height: 250 },
  minSize: { width: 100, height: 80 },
  recommendedSizes: ['480x480', '300x250', '300x600', '970x250'],
  settingsSchema: SCHEMA,
  slots: [
    // 'image' keeps its name so the old Zoom product image becomes the top image.
    { name: 'image', label: 'Top image', kind: 'image', required: true, max: 1 },
    { name: 'hidden', label: 'Hidden image', kind: 'image', required: true, max: 1 },
  ],
  capturesPointer: true,
  emits: ['interaction_start', 'peek', 'reveal_complete'],
  weightBudgetKB: 7,
  styles: STYLES,
  render: (p, s, ctx) => output(p, s, ctx, false),
  runtime: RUNTIME,
  backupState: (p, s, ctx) => output(p, s, ctx, true),
};
