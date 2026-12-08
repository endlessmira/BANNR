import { px, round, rule } from '@/renderer/css';
import { HINT_FIELD, THREE_CSS, faceContent } from '../three';
import type { ComponentDefinition, ComponentRenderCtx, ResolvedProps, ResolvedSlots, SettingsSchema } from '../types';

/** The Auto peek settings show only while Auto peek is on (they form its switch card). */
const PEEK = { key: 'autoPeek', is: ['true'] } as const;

const SCHEMA: SettingsSchema = {
  style: { type: 'select', label: 'Style', default: 'single', options: [['single', 'Flip (one card)'], ['parallax', 'Flip Parallax (two halves)']] },
  angle: {
    type: 'slider', label: 'Angle', default: 0, min: 0, max: 180, step: 5, suffix: '°',
    help: '0° flips sideways, 90° flips up and down, anything in between flips diagonally.',
  },
  interaction: {
    type: 'select', label: 'Flip on', default: 'both',
    options: [['both', 'Tap and drag'], ['tap', 'Tap'], ['drag', 'Drag'], ['hover', 'Hover']],
    help: 'Drag: a tap opens the landing page. Hover: the card turns while the mouse is over it; on phones a tap flips it.',
  },
  speed: { type: 'slider', label: 'Flip duration', default: 0.7, min: 0.2, max: 2, step: 0.1, suffix: 's' },
  exitOnBack: {
    type: 'toggle', label: 'Tap on the back opens landing page', default: true,
    help: 'A tap on the front flips the card (with Flip on: Drag, it opens the landing page). A drag never opens it.',
  },
  autoPeek: { type: 'toggle', label: 'Auto peek', default: true, help: 'If nobody has touched it yet, it flips to the back and returns.' },
  peekDelay: { type: 'number', label: 'Peek after', default: 3, min: 1, max: 10, step: 0.5, suffix: 's', when: PEEK },
  peekCount: {
    type: 'number', label: 'Peeks', default: 1, min: 1, max: 10, step: 1, when: PEEK,
    help: 'How many times it flips to the back and returns. Peeking stops at 30 s.',
  },
  peekHold: {
    type: 'number', label: 'Back shows for', default: 1.5, min: 0.5, max: 5, step: 0.5, suffix: 's', when: PEEK,
    help: 'Counted from the start of the flip.',
  },
  peekGap: { type: 'number', label: 'Time between peeks', default: 2, min: 0.5, max: 10, step: 0.5, suffix: 's', when: PEEK },
  fit: { type: 'select', label: 'Image fit', default: 'cover', options: [['cover', 'Cover'], ['contain', 'Contain']] },
  ...HINT_FIELD,
};

/**
 * The card's transform for a turn of `deg` degrees at this Angle (0° = sideways, 90° = up and down).
 * It turns around the axis (-sin a, cos a, 0). Same maths as rot() in the runtime: keep them identical.
 */
export function flipTransform(angle: number, deg: number): string {
  const a = ((Number(angle) || 0) * Math.PI) / 180;
  const ca = Number(Math.cos(a).toFixed(4));
  const sa = Number(Math.sin(a).toFixed(4));
  if (sa === 0) return `rotateY(${ca < 0 ? -deg : deg}deg)`;
  if (ca === 0) return `rotateX(${sa > 0 ? -deg : deg}deg)`;
  return `rotate3d(${-sa},${ca},0,${deg}deg)`;
}

function output(p: ResolvedProps, slots: ResolvedSlots, ctx: ComponentRenderCtx, backup: boolean) {
  const fit = String(p.fit);
  const front = faceContent(slots.front?.[0], fit, 0, 'Front');
  const back = faceContent(slots.back?.[0], fit, 1, 'Back');
  const css = rule(`${ctx.sel} .bcf,${ctx.sel} .bcf-half`, { perspective: px(round(Math.max(ctx.width, ctx.height) * 3)) }) +
    // The back is turned half way around the same axis, so it reads the right way up after the flip.
    rule(`${ctx.sel} .bcf-b`, { transform: flipTransform(Number(p.angle), 180) });
  if (backup) return { html: `<div class="bcf"><div class="bcf-s">${front}</div></div>`, css };
  const card = (f: string, b: string): string =>
    `<div class="bcf-card"><div class="bcf-s">${f}</div><div class="bcf-s bcf-b" data-link="1">${b}</div></div>`;
  const html = p.style === 'parallax'
    ? '<div class="bcf bcf-par">' +
      ['', ' bcf-lo'].map((c) => `<div class="bcf-half${c}">${card(`<div class="bcf-in">${front}</div>`, `<div class="bcf-in">${back}</div>`)}</div>`).join('') +
      '</div>'
    : `<div class="bcf">${card(front, back)}</div>`;
  return { html, css };
}

const RUNTIME = String.raw`bannr.define('flip', function (el, p) {
  var root = el.querySelector('.bcf');
  if (!root) return null;
  var cards = root.querySelectorAll('.bcf-card');
  if (!cards.length) return null;
  var stag = cards.length > 1 ? 0.15 : 0, mode = String(p.interaction || 'both');
  var canDrag = mode === 'both' || mode === 'drag';
  var A = (Number(p.angle) || 0) * Math.PI / 180, ca = +Math.cos(A).toFixed(4), sa = +Math.sin(A).toFixed(4);
  var dur = Math.max(0.1, Number(p.speed) || 0.7), ang = 0, a0 = 0, was = false, size = 1;
  var dragging = false, started = false, touched = false, peekT = 0, peek = 0, out = false;
  var wait = Math.max(1, Number(p.peekDelay) || 3) * 1000;
  var count = Math.max(1, Math.round(Number(p.peekCount) || 1));
  var hold = Math.max(300, (Number(p.peekHold) || 1.5) * 1000), gap = Math.max(0, (Number(p.peekGap) || 0) * 1000);
  el.style.touchAction = !canDrag ? 'manipulation' : Math.abs(sa) > Math.abs(ca) ? 'pan-x' : 'pan-y';
  function rot(d) {
    return sa === 0 ? 'rotateY(' + (ca < 0 ? -d : d) + 'deg)'
      : ca === 0 ? 'rotateX(' + (sa > 0 ? -d : d) + 'deg)'
      : 'rotate3d(' + (-sa) + ',' + ca + ',0,' + d + 'deg)';
  }
  function apply(anim) {
    for (var i = 0; i < cards.length; i++) {
      cards[i].style.transition = anim ? 'transform ' + dur + 's cubic-bezier(.22,1,.36,1) ' + (i * stag) + 's' : 'none';
      cards[i].style.transform = rot(ang);
    }
  }
  function flipped() { return Math.round(ang / 180) % 2 !== 0; }
  function to(k, before, quiet) {
    ang = k * 180;
    apply(true);
    if (!quiet && flipped() !== before) bannr.track('flip');
  }
  function turn(dir, quiet) { var b = flipped(); to(Math.round(ang / 180) + dir, b, quiet); }
  var stopHint = p.hint ? bannr.hint(root, 1500) : function () {};
  function first() {
    touched = true;
    stopHint();
    if (!started) { started = true; bannr.track('interaction_start'); }
  }
  // Auto peek: flip at wait + n * (hold + gap), back after hold; count times; never after 30 s.
  var lp = bannr.loop(function (dt) {
    if (touched) { lp.stop(); return; }
    peekT += dt;
    var at = wait + peek * (hold + gap);
    if (!out) {
      if (at > 30000) { lp.stop(); return; }
      if (peekT >= at) { out = true; turn(1, true); }
    } else if (peekT >= at + hold) {
      out = false; peek++; turn(-1, true);
      if (peek >= count) lp.stop();
    }
  });
  if (p.autoPeek && !bannr.reducedMotion) lp.start();
  function enter(e) { if (e.pointerType !== 'mouse') return; first(); if (!flipped()) turn(1, false); }
  function leave(e) { if (e.pointerType !== 'mouse') return; if (flipped()) turn(-1, false); }
  if (mode === 'hover') { el.addEventListener('pointerenter', enter); el.addEventListener('pointerleave', leave); }
  var off = bannr.gesture(el, {
    start: first,
    move: function (g) {
      if (!canDrag) return;
      if (!dragging) {
        dragging = true; a0 = ang; was = flipped();
        size = Math.abs((el.offsetWidth || 1) * ca) + Math.abs((el.offsetHeight || 1) * sa) || 1;
      }
      ang = a0 + ((g.dx * ca + g.dy * sa) / size) * 180;
      apply(false);
    },
    end: function (g) {
      if (!dragging) return;
      dragging = false;
      var k = ang / 180, vel = g.vx * ca + g.vy * sa;
      to(vel > 0.3 ? Math.ceil(k) : vel < -0.3 ? Math.floor(k) : Math.round(k), was, false);
    },
    tap: function () {
      if (flipped() && p.exitOnBack) return false;
      // Drag only: a tap on the front opens the landing page.
      if (mode === 'drag') return flipped();
      turn(1, false);
      return true;
    }
  }, { tapToExit: true });
  return { destroy: function () {
    lp.stop(); off(); stopHint();
    el.removeEventListener('pointerenter', enter);
    el.removeEventListener('pointerleave', leave);
  } };
});`;

export const flip: ComponentDefinition = {
  type: 'flip',
  version: 1,
  label: 'Flip',
  category: '3d',
  description: 'Tap, drag or hover to flip between a front and a back creative.',
  hidePresetCards: true,
  // No Preset picker: Style chooses Flip Parallax. The preset stays so layers that use it keep working.
  hidePresetPicker: true,
  icon: '⟲',
  presets: [{ id: 'parallax', label: 'Flip Parallax', description: 'The top and bottom halves flip one after the other.', props: { style: 'parallax' } }],
  // Old layers: "Flips: Up and down" is Angle 90°, "Sideways" is 0°. Safe to run twice.
  upgradeProps: (raw) => {
    const { direction, ...rest } = raw;
    return direction === 'v' && rest.angle === undefined ? { ...rest, angle: 90 } : rest;
  },
  defaultSize: { width: 300, height: 250 },
  minSize: { width: 80, height: 80 },
  recommendedSizes: ['480x480', '300x250', '300x600', '320x480'],
  settingsSchema: SCHEMA,
  slots: [
    { name: 'front', label: 'Front', kind: 'image', required: true, max: 1 },
    // Only the back opens a URL: a tap on the front flips the card.
    { name: 'back', label: 'Back', kind: 'image', required: true, max: 1, linkable: true },
  ],
  linkItem: 'Side',
  itemUrls: (_p, slots) => ['', (slots.back ?? []).find((v) => v.kind === 'image')?.url ?? ''],
  capturesPointer: true,
  emits: ['interaction_start', 'flip'],
  weightBudgetKB: 6,
  styles:
    '.bcf{position:relative;width:100%;height:100%}.bcf-half{position:relative;height:50%}' +
    '.bcf-card{position:relative;width:100%;height:100%;transform-style:preserve-3d}' +
    '.bcf-s{position:absolute;inset:0;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden}' +
    '.bcf-b{transform:rotateY(180deg)}' +
    '.bcf-in{position:absolute;left:0;top:0;width:100%;height:200%}.bcf-lo .bcf-in{top:-100%}' + THREE_CSS,
  render: (p, s, ctx) => output(p, s, ctx, false),
  runtime: RUNTIME,
  backupState: (p, s, ctx) => output(p, s, ctx, true),
};
