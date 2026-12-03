import { describe, expect, it } from 'vitest';
import { TOKENS, contrast } from './tokens';

describe('design tokens', () => {
  it('are lowercase 6-digit hex colours', () => {
    for (const [name, hex] of Object.entries(TOKENS)) expect(hex, name).toMatch(/^#[0-9a-f]{6}$/);
  });

  const text = [
    ['ink', 'panel', 4.5],
    ['ink', 'shell', 4.5],
    ['ink', 'raised', 4.5],
    ['ink', 'selection', 4.5],
    ['muted', 'panel', 4.5],
    ['muted', 'raised', 4.5],
    ['shell', 'amber', 4.5],
    ['shell', 'amber-hover', 4.5],
    ['shell', 'pressed', 4.5],
    ['pass', 'pass-bg', 4.5],
    ['warn', 'warn-bg', 4.5],
    ['error', 'error-bg', 4.5],
  ] as const;
  for (const [fg, bg, min] of text) {
    it(`text ${fg} on ${bg} meets ${min}:1`, () => {
      expect(contrast(TOKENS[fg], TOKENS[bg])).toBeGreaterThanOrEqual(min);
    });
  }

  const boundaries = [
    ['edge', 'panel', 3],
    ['edge', 'shell', 3],
    ['focus', 'panel', 3],
    ['focus', 'shell', 3],
    ['amber', 'panel', 3],
  ] as const;
  for (const [fg, bg, min] of boundaries) {
    it(`boundary ${fg} on ${bg} meets ${min}:1`, () => {
      expect(contrast(TOKENS[fg], TOKENS[bg])).toBeGreaterThanOrEqual(min);
    });
  }
});
