import { px, round, rule, safeColor } from '@/renderer/css';
import type { ComponentDefinition, ComponentRenderCtx, ResolvedProps, SettingsSchema } from '../types';

/**
 * ANIMATED GRADIENT: Motion = Sweep (the colours move back and forth, as before) or Rotation (the colours flow
 * along the Angle in an endless loop: 1, 2, 3, 1, 2, 3…). Rotation: a square as big as the diagonal, turned to
 * the Angle, holds a strip with the colours twice; the strip moves by one round, so the loop has no seam.
 * Pure CSS; the editor and the backup show it still.
 */
const SWEEP = { key: 'motion', is: ['sweep'] } as const;
const ROTATE = { key: 'motion', is: ['rotate'] } as const;

const SCHEMA: SettingsSchema = {
  colorCount: { type: 'slider', label: 'Colours', default: 3, min: 2, max: 5, step: 1 },
  color1: { type: 'color', label: 'Colour 1', default: '#f2a902' },
  color2: { type: 'color', label: 'Colour 2', default: '#ff3ea5' },
  // Only as many colour fields as the Colours slider picks (hidden ones keep their values).
  color3: { type: 'color', label: 'Colour 3', default: '#7c3aed', when: { key: 'colorCount', is: ['3', '4', '5'] } },
  color4: { type: 'color', label: 'Colour 4', default: '#22d3ee', when: { key: 'colorCount', is: ['4', '5'] } },
  color5: { type: 'color', label: 'Colour 5', default: '#16a34a', when: { key: 'colorCount', is: ['5'] } },
  angle: { type: 'number', label: 'Angle', default: 135, min: 0, max: 360, suffix: '°' },
  motion: {
    type: 'select', label: 'Motion', default: 'sweep',
    options: [['sweep', 'Sweep'], ['rotate', 'Rotation (colours loop)']],
    help: 'Sweep moves the colours back and forth. Rotation: the colours flow along the Angle in an endless loop (1, 2, 3, 1, 2, 3…). Add 180° to the Angle to flow the other way.',
  },
  speed: { type: 'slider', label: 'Seconds per sweep', default: 6, min: 2, max: 20, step: 0.5, suffix: 's', when: SWEEP },
  sweeps: {
    type: 'number', label: 'Sweeps', default: 4, min: 1, max: 10, step: 1, when: SWEEP,
    help: 'Stops after this many sweeps. Keep sweeps × seconds within your animation limit (30 s by default).',
  },
  rotateSpeed: {
    type: 'number', label: 'Seconds per rotation', default: 6, min: 1, max: 30, step: 0.5, suffix: 's', when: ROTATE,
    help: 'The time for every colour to pass once.',
  },
  rotations: {
    type: 'number', label: 'Rotations', default: 4, min: 1, max: 30, step: 1, when: ROTATE,
    help: 'Stops after this many. Keep rotations × seconds within your animation limit (30 s by default).',
  },
};

function colours(p: ResolvedProps): string[] {
  const n = Math.max(2, Math.min(5, Math.round(Number(p.colorCount))));
  return [p.color1, p.color2, p.color3, p.color4, p.color5].slice(0, n).map((c) => safeColor(String(c), '#000'));
}

const gradient = (p: ResolvedProps): string => `linear-gradient(${round(Number(p.angle))}deg,${colours(p).join(',')})`;

/** The Rotation strip: the colours twice and the first again, so moving it by half its width loops without a seam. */
export function loopGradient(p: ResolvedProps): string {
  const c = colours(p);
  return `linear-gradient(90deg,${[...c, ...c, c[0] ?? '#000'].join(',')})`;
}

function output(p: ResolvedProps, ctx: ComponentRenderCtx, still: boolean) {
  if (p.motion === 'rotate') {
    // A square as big as the diagonal (+ 2 px), centred and turned to the Angle, so it always covers the box.
    const D = Math.ceil(Math.sqrt(ctx.width * ctx.width + ctx.height * ctx.height)) + 2;
    const css = [
      rule(`${ctx.sel} .bc-grad-f`, {
        left: '50%', top: '50%', width: px(D), height: px(D), margin: `${px(-D / 2)} 0 0 ${px(-D / 2)}`,
        transform: `rotate(${round(Number(p.angle) - 90)}deg)`,
      }),
      rule(`${ctx.sel} .bc-grad-s`, {
        width: px(D * 2), background: loopGradient(p),
        animation: still ? 'none' : `bc-grad-cycle ${round(Number(p.rotateSpeed))}s linear 0s ${Math.round(Number(p.rotations))} normal both`,
      }),
    ].join('\n');
    return { html: '<div class="bc-grad"><div class="bc-grad-f"><div class="bc-grad-s"></div></div></div>', css };
  }
  const css = still
    ? rule(`${ctx.sel} .bc-grad-f`, { background: gradient(p), animation: 'none' })
    : rule(`${ctx.sel} .bc-grad-f`, {
        background: gradient(p),
        'background-size': '400% 400%',
        animation: `bc-grad-move ${round(Number(p.speed))}s ease-in-out 0s ${Math.round(Number(p.sweeps))} alternate both`,
      });
  return { html: '<div class="bc-grad"><div class="bc-grad-f"></div></div>', css };
}

export const gradient_: ComponentDefinition = {
  type: 'gradient',
  version: 1,
  label: 'Animated Gradient',
  category: 'motion',
  description: 'A smoothly shifting multi-colour background: the colours sweep back and forth, or flow in an endless loop.',
  icon: '◐',
  defaultSize: { width: 480, height: 480 },
  minSize: { width: 10, height: 10 },
  recommendedSizes: ['480x480', '300x250', '300x600', '970x250'],
  settingsSchema: SCHEMA,
  // A whole number of colours, so the colour fields shown match the colours used (a typed 3.5 would not).
  upgradeProps: (raw) => (typeof raw.colorCount === 'number' ? { ...raw, colorCount: Math.round(raw.colorCount) } : { ...raw }),
  slots: [],
  capturesPointer: false,
  addAsBackground: true,
  emits: [],
  weightBudgetKB: 3,
  styles:
    '.bc-grad{position:relative;width:100%;height:100%;overflow:hidden}.bc-grad-f{position:absolute;inset:0}' +
    '.bc-grad-s{position:absolute;left:0;top:0;height:100%}' +
    '@keyframes bc-grad-move{0%{background-position:0% 50%}100%{background-position:100% 50%}}' +
    '@keyframes bc-grad-cycle{from{transform:translateX(0)}to{transform:translateX(-50%)}}' +
    '@media (prefers-reduced-motion:reduce){.bc-grad-f,.bc-grad-s{animation:none!important}}',
  render: (p, _s, ctx) => output(p, ctx, false),
  // Pure CSS: nothing to run.
  runtime: "bannr.define('gradient', function () { return null; });",
  backupState: (p, _s, ctx) => output(p, ctx, true),
};
