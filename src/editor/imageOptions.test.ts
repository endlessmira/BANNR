import { describe, expect, it } from 'vitest';
import { jpgName, presetSettings, targetSize } from './imageOptions';

describe('image upload options', () => {
  it('each option has its longest side and quality', () => {
    const custom = { maxSide: 1000, quality: 50 };
    expect(presetSettings('recommended', 960, custom)).toEqual({ maxSide: 960, quality: 0.82 });
    expect(presetSettings('smaller', 960, custom)).toEqual({ maxSide: 960, quality: 0.7 });
    expect(presetSettings('smallest', 960, custom)).toEqual({ maxSide: 480, quality: 0.6 });
    expect(presetSettings('smallest', 2400, custom).maxSide).toBe(1200);
    expect(presetSettings('custom', 960, custom)).toEqual({ maxSide: 1000, quality: 0.5 });
    expect(presetSettings('original', 960, custom).maxSide).toBe(Infinity);
  });
  it('sizes keep their proportions and never grow; JPG names', () => {
    expect(targetSize({ width: 2400, height: 1600 }, 960)).toEqual({ width: 960, height: 640 });
    expect(targetSize({ width: 300, height: 200 }, 960)).toEqual({ width: 300, height: 200 });
    expect(jpgName('photo.final.png')).toBe('photo.final.jpg');
    expect(jpgName('noext')).toBe('noext.jpg');
  });
});
