import { px, round, rule, safeColor } from '@/renderer/css';
import { HINT_FIELD, TAP_FIELD, THREE_CSS, faceContent } from '../three';
import type { ComponentDefinition, ComponentRenderCtx, ResolvedProps, ResolvedSlots, SettingsSchema } from '../types';

/**
 * 50:50: wipe between a before and an after image with a divider line. The line follows a drag, or the mouse
 * (hover mode; touch screens still drag). The handle has its own icon, shape, size, colours and an optional pulse.
 */
const HANDLE = { key: 'showHandle', is: ['true'] } as const;
/** Icons drawn inside a shape (not Plain, not the side icons): these have a shape and an icon colour. */
const ROUND = { key: 'handleIcon', is: ['arrows', 'chevrons', 'grip', 'play'] } as const;
/** Every icon except None: a handle is drawn. */
const DRAWN = { key: 'handleIcon', is: ['arrows', 'chevrons', 'side-arrows', 'side-chevrons', 'grip', 'play'] } as const;
const AUTO = { key: 'autoPlay', is: ['true'] } as const;

const svg = (d: string, fill = false): string =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="${fill ? 'currentColor' : 'none'}" stroke="${fill ? 'none' : 'currentColor'}" ` +
  `stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;

/** Handle icons. The "side-…" icons sit on each side of the line, without a background shape. */
const ICONS: Readonly<Record<string, string>> = {
  arrows: svg('M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4'),
  chevrons: svg('M9 6l-6 6 6 6M15 6l6 6-6 6'),
  'side-arrows': svg('M16 5L5 12l11 7z', true) + svg('M8 5l11 7-11 7z', true),
  'side-chevrons': svg('M15 5l-7 7 7 7') + svg('M9 5l7 7-7 7'),
  grip: svg('M9 5v14M15 5v14'),
  play: svg('M9 5l10 7-10 7z', true),
  dot: '',
};

const SCHEMA: SettingsSchema = {
  control: {
    type: 'select', label: 'Move the line by', default: 'drag',
    options: [['drag', 'Dragging'], ['hover', 'Hovering (mouse); dragging on touch screens']],
  },
  orientation: {
    type: 'select', label: 'Divider', default: 'v',
    options: [['v', 'Vertical line (moves sideways)'], ['h', 'Horizontal line (moves up and down)']],
  },
  start: { type: 'number', label: 'Start position', default: 50, min: 0, max: 100, suffix: '%' },
  fit: { type: 'select', label: 'Image fit', default: 'cover', options: [['cover', 'Cover'], ['contain', 'Contain']] },
  lineColor: { type: 'color', label: 'Line colour', default: '#ffffff' },
  lineWidth: { type: 'number', label: 'Line width', default: 3, min: 1, max: 12, suffix: 'px' },
  glow: { type: 'toggle', label: 'Glowing line', default: false },
  showHandle: { type: 'toggle', label: 'Handle', default: true },
  handleIcon: {
    type: 'select', label: 'Handle icon', default: 'arrows', when: HANDLE,
    options: [
      ['arrows', 'Arrows ⇔ in a circle'], ['chevrons', 'Chevrons ‹ › in a circle'],
      ['side-arrows', 'Arrows on each side of the line'], ['side-chevrons', 'Chevrons on each side of the line'],
      ['grip', 'Grip lines'], ['play', 'Play ▶'], ['dot', 'None (just the line)'],
    ],
  },
  handleShape: {
    type: 'select', label: 'Handle shape', default: 'circle', when: ROUND,
    options: [['circle', 'Circle'], ['square', 'Rounded square'], ['pill', 'Pill']],
  },
  handleSize: { type: 'number', label: 'Handle size', default: 36, min: 20, max: 72, suffix: 'px', when: DRAWN },
  handleColor: { type: 'color', label: 'Handle colour', default: '#ffffff', when: DRAWN },
  handleIconColor: { type: 'color', label: 'Handle icon colour', default: '#111111', when: ROUND },
  handlePulse: {
    type: 'toggle', label: 'Pulsing handle', default: false, when: DRAWN,
    help: 'Pulses 5 times, and stops at the first touch.',
  },
  autoPlay: { type: 'toggle', label: 'Auto-play', default: false, help: 'The line sweeps back and forth until someone touches it.' },
  playSpeed: { type: 'number', label: 'Seconds per sweep', default: 3, min: 1, max: 10, step: 0.5, suffix: 's', when: AUTO },
  playRange: { type: 'number', label: 'Sweep range', default: 30, min: 10, max: 50, suffix: '%', when: AUTO },
  autoStop: {
    type: 'number', label: 'Auto-play stops after', default: 12, min: 3, max: 30, suffix: 's', when: AUTO,
    help: 'Keeps the banner within the animation limit (30 s by default).',
  },
  ...HINT_FIELD,
  ...TAP_FIELD,
};

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

function output(p: ResolvedProps, slots: ResolvedSlots, ctx: ComponentRenderCtx) {
  const v = p.orientation !== 'h';
  const start = Number(p.start);
  const pos = round(clamp(Number.isFinite(start) ? start : 50, 0, 100), 1);
  const fit = String(p.fit);
  const icon = ICONS[String(p.handleIcon)] !== undefined ? String(p.handleIcon) : 'arrows';
  const shape = icon !== 'dot' && ['circle', 'square', 'pill'].includes(String(p.handleShape)) ? String(p.handleShape) : 'circle';
  const handle = p.showHandle === true && icon !== 'dot' ? `<span class="bwp-h">${ICONS[icon] ?? ''}</span>` : '';
  const html =
    `<div class="bwp" data-o="${v ? 'v' : 'h'}" data-hi="${icon}" data-hs="${shape}"${p.handlePulse === true ? ' data-pulse=""' : ''}` +
    ` data-ctl="${p.control === 'hover' ? 'hover' : 'drag'}" style="--p:${pos}%">` +
    `<div class="bwp-a">${faceContent(slots.after?.[0], fit, 1, 'After')}</div>` +
    `<div class="bwp-b">${faceContent(slots.before?.[0], fit, 0, 'Before')}</div>` +
    `<div class="bwp-line">${handle}</div></div>`;
  const line = safeColor(String(p.lineColor), '#fff');
  const css = [
    rule(`${ctx.sel} .bwp`, {
      '--lw': px(Number(p.lineWidth)),
      '--hs': px(clamp(Number(p.handleSize) || 36, 20, 72)),
      '--hc': safeColor(String(p.handleColor), '#fff'),
      '--ic': safeColor(String(p.handleIconColor), '#111'),
    }),
    rule(`${ctx.sel} .bwp-line`, { background: line, 'box-shadow': p.glow === true ? `0 0 12px 3px ${line}` : undefined }),
  ].join('\n');
  return { html, css };
}

const STYLES =
  '.bwp{position:relative;width:100%;height:100%;overflow:hidden}.bwp-a,.bwp-b{position:absolute;inset:0}' +
  '.bwp img{display:block;width:100%;height:100%;-webkit-user-drag:none;user-select:none}' +
  '.bwp[data-o="v"] .bwp-b{clip-path:inset(0 calc(100% - var(--p)) 0 0)}' +
  '.bwp[data-o="h"] .bwp-b{clip-path:inset(0 0 calc(100% - var(--p)) 0)}' +
  '.bwp-line{position:absolute;z-index:5;pointer-events:none}' +
  '.bwp[data-o="v"] .bwp-line{top:0;bottom:0;left:var(--p);width:var(--lw,3px);margin-left:calc(var(--lw,3px) / -2)}' +
  '.bwp[data-o="h"] .bwp-line{left:0;right:0;top:var(--p);height:var(--lw,3px);margin-top:calc(var(--lw,3px) / -2)}' +
  '.bwp-h{--w:var(--hs,36px);--h:var(--hs,36px);position:absolute;left:50%;top:50%;width:var(--w);height:var(--h);' +
  'margin:calc(var(--h) / -2) 0 0 calc(var(--w) / -2);display:flex;align-items:center;justify-content:center;' +
  'border-radius:50%;background:var(--hc,#fff);color:var(--ic,#111);box-shadow:0 2px 8px rgba(0,0,0,.3)}' +
  '.bwp-h svg{display:block;width:56%;height:56%}' +
  '.bwp[data-hs="square"] .bwp-h{border-radius:24%}' +
  '.bwp[data-hs="pill"] .bwp-h{--w:calc(var(--hs,36px) * .62);--h:calc(var(--hs,36px) * 1.3);border-radius:999px}' +
  '.bwp[data-hs="pill"] .bwp-h svg{width:80%}' +
  '.bwp[data-hi^="side"] .bwp-h{--w:calc(var(--hs,36px) * 1.7);--h:var(--hs,36px);justify-content:space-between;border-radius:0;' +
  'background:none;box-shadow:none;color:var(--hc,#fff);filter:drop-shadow(0 1px 3px rgba(0,0,0,.5))}' +
  '.bwp[data-hi^="side"] .bwp-h svg{width:36%;height:62%}' +
  '.bwp[data-o="h"]:not([data-hi="play"]) .bwp-h{rotate:90deg}' +
  '.bwp[data-pulse] .bwp-h{animation:var(--pn,bwp-pulse) 1.2s ease-in-out 5}@keyframes bwp-pulse{50%{transform:scale(1.15)}}' +
  '@media (prefers-reduced-motion:reduce){.bwp-h{animation:none!important}}' + THREE_CSS;

const RUNTIME = String.raw`bannr.define('wipe', function (el, p) {
  var root = el.querySelector('.bwp');
  if (!root) return null;
  var v = root.getAttribute('data-o') !== 'h';
  var hover = p.control === 'hover';
  var base = Number(p.start);
  if (!isFinite(base)) base = 50;
  var started = false, touched = false, dragging = false, moved = false, t = 0, played = 0;
  var period = Math.max(1, Number(p.playSpeed) || 3) * 1000, range = Number(p.playRange) || 30;
  var stopAfter = Math.min(30, Math.max(1, Number(p.autoStop) || 12)) * 1000;
  el.style.touchAction = v ? 'pan-y' : 'pan-x';
  function set(x) { var q = Math.max(0, Math.min(100, x)); root.style.setProperty('--p', (Math.round(q * 10) / 10) + '%'); }
  function at(e) {
    var r = el.getBoundingClientRect();
    return v ? ((e.clientX - r.left) / (r.width || 1)) * 100 : ((e.clientY - r.top) / (r.height || 1)) * 100;
  }
  function first() { if (!started) { started = true; bannr.track('interaction_start'); } }
  // The first touch stops auto-play, the hint and the handle pulse.
  function touch() { if (!touched) { touched = true; stopHint(); root.style.setProperty('--pn', 'none'); } }
  var lp = bannr.loop(function (dt) {
    if (touched) { lp.stop(); return; }
    played += dt; t += dt;
    if (played > stopAfter) { set(base); lp.stop(); return; }
    set(base + range * Math.sin((t / period) * Math.PI * 2));
  });
  if (p.autoPlay && !bannr.reducedMotion) lp.start();
  var stopHint = p.hint ? bannr.hint(root, 1500) : function () {};
  // Hover mode: the line follows the mouse. Touch screens cannot hover, so they still drag.
  function onMove(e) {
    if (!hover || dragging || e.pointerType !== 'mouse') return;
    touch(); first(); moved = true;
    set(at(e));
  }
  function onLeave(e) { if (moved && e.pointerType === 'mouse') { moved = false; bannr.track('wipe'); } }
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerleave', onLeave);
  var off = bannr.gesture(el, {
    start: function () { touch(); },
    move: function (g) { dragging = true; first(); set(at(g.event)); },
    end: function () { dragging = false; bannr.track('wipe'); }
  }, { tapToExit: p.tapToExit !== false });
  return { destroy: function () {
    lp.stop(); off(); stopHint();
    el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerleave', onLeave);
  } };
});`;

export const wipe: ComponentDefinition = {
  type: 'wipe',
  version: 1,
  label: '50:50',
  category: 'reveal',
  description: 'Drag or hover a divider line to wipe between a before and an after image.',
  hidePresetCards: true,
  hidePresetPicker: true,
  icon: '◧',
  presets: [
    { id: 'wipe', label: 'Wipe', description: 'A glowing divider line you drag.', props: { glow: true, autoPlay: false } },
    {
      id: 'box', label: '50:50 Box', description: 'Starts split in half and sweeps on its own, with a pulsing play handle.',
      props: { glow: false, autoPlay: true, handleIcon: 'play', handlePulse: true },
    },
  ],
  defaultSize: { width: 300, height: 250 },
  minSize: { width: 100, height: 80 },
  recommendedSizes: ['480x480', '300x250', '300x600', '970x250'],
  settingsSchema: SCHEMA,
  // Old projects: the "50:50 Box" style becomes the play icon with a pulse. Labels are no longer used.
  upgradeProps: (raw) => {
    if (raw.style === undefined) return { ...raw };
    const { style, ...rest } = raw;
    return style === 'box' ? { handleIcon: 'play', handlePulse: true, ...rest } : rest;
  },
  slots: [
    { name: 'before', label: 'Before image', kind: 'image', required: true, max: 1 },
    { name: 'after', label: 'After image', kind: 'image', required: true, max: 1 },
  ],
  capturesPointer: true,
  emits: ['interaction_start', 'wipe'],
  weightBudgetKB: 7,
  styles: STYLES,
  render: (p, s, ctx) => output(p, s, ctx),
  runtime: RUNTIME,
  backupState: (p, s, ctx) => output(p, s, ctx),
};
