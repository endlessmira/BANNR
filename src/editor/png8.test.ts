import { describe, expect, it } from 'vitest';
import { crc32, encodePng8, quantize } from './png8';

const rgba = (list: number[][]): Uint8ClampedArray => Uint8ClampedArray.from(list.flat());

describe('256-colour PNG', () => {
  it('keeps a few colours exactly and gives transparent pixels entry 0', () => {
    const q = quantize(rgba([[255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 0, 0], [255, 0, 0, 255]]));
    expect(q.count).toBe(3);
    expect([...q.palette.subarray(0, 4)]).toEqual([0, 0, 0, 0]);
    expect(q.indices[2]).toBe(0);
    expect(q.indices[0]).toBe(q.indices[3]);
    expect(q.indices[0]).not.toBe(q.indices[1]);
  });
  it('never uses more than 256 colours', () => {
    const px: number[][] = [];
    for (let i = 0; i < 4096; i++) px.push([i % 256, (i * 7) % 256, (i * 13) % 256, 255]);
    const q = quantize(rgba(px));
    expect(q.count).toBeLessThanOrEqual(256);
    expect(q.indices.length).toBe(4096);
  });
  it('writes a palette PNG with transparency', async () => {
    expect(crc32(new TextEncoder().encode('IEND'))).toBe(0xae426082);
    const q = quantize(rgba([[255, 0, 0, 255], [0, 0, 0, 0]]));
    const png = await encodePng8(2, 1, q, async (d) => d);
    expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    expect(png[25]).toBe(3); // IHDR colour type: palette
    const text = new TextDecoder('latin1').decode(png);
    expect(text).toContain('PLTE');
    expect(text).toContain('tRNS');
    expect([...png.subarray(png.length - 8)]).toEqual([73, 69, 78, 68, 0xae, 0x42, 0x60, 0x82]); // IEND + its CRC
  });
});
