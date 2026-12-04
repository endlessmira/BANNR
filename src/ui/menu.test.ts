import { describe, expect, it } from 'vitest';
import { type MenuItem, tidy } from './menu';

describe('menu separators', () => {
  it('drops separators at the ends and doubles', () => {
    const a: MenuItem = { label: 'A', onSelect: () => {} };
    const b: MenuItem = { label: 'B', onSelect: () => {} };
    expect(tidy(['sep', a, 'sep', 'sep', b, 'sep'])).toEqual([a, 'sep', b]);
    expect(tidy(['sep', 'sep'])).toEqual([]);
  });
});
