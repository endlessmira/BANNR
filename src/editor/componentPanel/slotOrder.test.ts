import { describe, expect, it } from 'vitest';
import { finalIndex, insertionIndex, moveTo } from './slotOrder';

describe('slot order', () => {
  it('moves an item to an insertion point', () => {
    expect(moveTo(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
    expect(moveTo(['a', 'b', 'c'], 0, 3)).toEqual(['b', 'c', 'a']);
    expect(moveTo(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'a', 'c']);
  });
  it('does nothing when dropped in place or out of range', () => {
    expect(moveTo(['a', 'b'], 0, 0)).toEqual(['a', 'b']);
    expect(moveTo(['a', 'b'], 0, 1)).toEqual(['a', 'b']);
    expect(moveTo(['a', 'b'], 5, 0)).toEqual(['a', 'b']);
    expect(moveTo(['a', 'b'], 1, 99)).toEqual(['a', 'b']);
  });
  it('works out the final position', () => {
    expect(finalIndex(1, 0, 3)).toBe(0);
    expect(finalIndex(0, 3, 3)).toBe(2);
    expect(finalIndex(0, -4, 3)).toBe(0);
  });
  it('finds the insertion point under the pointer', () => {
    expect(insertionIndex([10, 50, 90], 5)).toBe(0);
    expect(insertionIndex([10, 50, 90], 60)).toBe(2);
    expect(insertionIndex([10, 50, 90], 200)).toBe(3);
  });
});
