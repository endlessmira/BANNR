// BANNR Design System colour tokens. Keep in sync with :root in src/styles/design-system.css
// (tests/e2e/design-system.spec.ts checks that the two match).
export const TOKENS = {
  shell: '#111113',
  panel: '#1b1b1f',
  divider: '#2c2c32',
  ink: '#ececf1',
  muted: '#9a9aa5',
  amber: '#f2a902',
  'amber-hover': '#f7cd6c',
  raised: '#24242a',
  edge: '#74747f',
  pressed: '#d78f00',
  selection: '#3b2e17',
  focus: '#a9cbff',
  pass: '#91e0af',
  warn: '#ffd284',
  error: '#ffafb0',
  'pass-bg': '#20352c',
  'warn-bg': '#392c19',
  'error-bg': '#3d2429',
} as const;

export type TokenName = keyof typeof TOKENS;

function channel(hex: string, i: number): number {
  const v = parseInt(hex.slice(i, i + 2), 16) / 255;
  return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92;
}

/** WCAG relative luminance of a #rrggbb colour. */
export function luminance(hex: string): number {
  return 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
}

/** WCAG contrast ratio between two #rrggbb colours (1 to 21). */
export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
