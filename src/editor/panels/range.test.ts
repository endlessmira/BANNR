import { describe, expect, it } from 'vitest';
import { checkRange } from './range';

describe('checkRange', () => {
  it('accepts values inside the range, including the ends', () => {
    expect(checkRange(0, 0, 100, '%')).toEqual({ ok: true, value: 0 });
    expect(checkRange(55, 0, 100, '%')).toEqual({ ok: true, value: 55 });
    expect(checkRange(100, 0, 100, '%')).toEqual({ ok: true, value: 100 });
  });
  it('explains the range for values outside it', () => {
    const r = checkRange(150, 0, 100, '%');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toBe('Enter a value from 0 to 100%.');
    expect(checkRange(-1, 0, 100, '%').ok).toBe(false);
    expect(checkRange(4, 5, 95, '%').ok).toBe(false);
  });
  it('rejects non-numbers', () => {
    expect(checkRange(Number.NaN, 0, 100).ok).toBe(false);
  });
});
