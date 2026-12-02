import { describe, expect, it } from 'vitest';
import { emptyImageName, emptyImageSize } from './emptyImage';

describe('empty layer image', () => {
  it('matches the component size in whole pixels, within safe limits', () => {
    expect(emptyImageSize(480, 480)).toEqual({ width: 480, height: 480 });
    expect(emptyImageSize(300.4, 249.6)).toEqual({ width: 300, height: 250 });
    expect(emptyImageSize(0, -5)).toEqual({ width: 1, height: 1 });
    expect(emptyImageSize(99999, Number.NaN)).toEqual({ width: 4096, height: 1 });
    expect(emptyImageName(970, 250)).toBe('empty-970x250.png');
  });
});
