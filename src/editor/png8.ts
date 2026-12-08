/**
 * 256-colour PNG (palette + transparency), for PNGs that must keep their transparency.
 * Plain JS: median-cut colour reduction, and the browser's own deflate (CompressionStream). No libraries.
 */
export interface Quantized { palette: Uint8Array; count: number; indices: Uint8Array }
export type Deflate = (data: Uint8Array) => Promise<Uint8Array>;

interface Bin { r: number; g: number; b: number; a: number; n: number }
type Ch = 'r' | 'g' | 'b' | 'a';
const CH: readonly Ch[] = ['r', 'g', 'b', 'a'];
const up = (v: number): number => (v << 3) | (v >> 2);
const keyOf = (r: number, g: number, b: number, a: number): number => ((r >> 3) << 15) | ((g >> 3) << 10) | ((b >> 3) << 5) | (a >> 3);

/** Reduces RGBA pixels to at most `max` colours. Fully transparent pixels share entry 0. */
export function quantize(px: Uint8ClampedArray, max = 256): Quantized {
  const total = Math.floor(px.length / 4);
  const hist = new Map<number, number>();
  let clear = false;
  for (let i = 0; i < total * 4; i += 4) {
    const a = px[i + 3] ?? 0;
    if (a < 8) { clear = true; continue; }
    const k = keyOf(px[i] ?? 0, px[i + 1] ?? 0, px[i + 2] ?? 0, a);
    hist.set(k, (hist.get(k) ?? 0) + 1);
  }
  const bins: Bin[] = [];
  hist.forEach((n, k) => { bins.push({ r: up((k >> 15) & 31), g: up((k >> 10) & 31), b: up((k >> 5) & 31), a: up(k & 31), n }); });

  // Median cut: split the box with the widest weighted colour range, at its weighted median.
  const slots = Math.max(1, max - (clear ? 1 : 0));
  const boxes: Bin[][] = bins.length > 0 ? [bins] : [];
  while (boxes.length < slots) {
    let bi = -1, best = 0, bc: Ch = 'r';
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (!b || b.length < 2) continue;
      let w = 0;
      for (const x of b) w += x.n;
      for (const c of CH) {
        let lo = 255, hi = 0;
        for (const x of b) { const v = x[c]; if (v < lo) lo = v; if (v > hi) hi = v; }
        const score = (hi - lo) * Math.sqrt(w);
        if (score > best) { best = score; bi = i; bc = c; }
      }
    }
    if (bi < 0) break;
    const b = (boxes[bi] ?? []).slice().sort((x, y) => x[bc] - y[bc]);
    let half = 0;
    for (const x of b) half += x.n;
    half /= 2;
    let m = 0, acc = 0;
    while (m < b.length - 1 && acc + (b[m]?.n ?? 0) < half) { acc += b[m]?.n ?? 0; m++; }
    m = Math.min(Math.max(1, m), b.length - 1);
    boxes.splice(bi, 1, b.slice(0, m), b.slice(m));
  }

  const pal: number[] = clear ? [0, 0, 0, 0] : [];
  for (const b of boxes) {
    let r = 0, g = 0, bl = 0, a = 0, n = 0;
    for (const x of b) { r += x.r * x.n; g += x.g * x.n; bl += x.b * x.n; a += x.a * x.n; n += x.n; }
    if (n > 0) pal.push(Math.round(r / n), Math.round(g / n), Math.round(bl / n), Math.round(a / n));
  }
  if (pal.length === 0) pal.push(0, 0, 0, 0);
  const count = pal.length / 4;
  const first = clear ? 1 : 0;

  // Every pixel takes the nearest palette colour (cached per 5-bit colour).
  const cache = new Map<number, number>();
  const indices = new Uint8Array(total);
  for (let p = 0; p < total; p++) {
    const i = p * 4;
    const a = px[i + 3] ?? 0;
    if (a < 8) { indices[p] = 0; continue; }
    const r = px[i] ?? 0, g = px[i + 1] ?? 0, b = px[i + 2] ?? 0;
    const k = keyOf(r, g, b, a);
    let best = cache.get(k);
    if (best === undefined) {
      best = first;
      let bd = Infinity;
      for (let j = first; j < count; j++) {
        const dr = r - (pal[j * 4] ?? 0), dg = g - (pal[j * 4 + 1] ?? 0), db = b - (pal[j * 4 + 2] ?? 0), da = a - (pal[j * 4 + 3] ?? 0);
        const d = dr * dr + dg * dg + db * db + 2 * da * da;
        if (d < bd) { bd = d; best = j; }
      }
      cache.set(k, best);
    }
    indices[p] = best;
  }
  return { palette: Uint8Array.from(pal), count, indices };
}

const CRC = ((): Uint32Array => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = (CRC[(c ^ (bytes[i] ?? 0)) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const v = new DataView(out.buffer);
  v.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  v.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

const SIGNATURE = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);

/** A palette PNG (colour type 3) with a tRNS chunk for transparency. */
export async function encodePng8(w: number, h: number, q: Quantized, deflate: Deflate): Promise<Uint8Array> {
  const ihdr = new Uint8Array(13);
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, w);
  v.setUint32(4, h);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 3; // palette
  const plte = new Uint8Array(q.count * 3);
  const alpha = new Uint8Array(q.count);
  let last = -1;
  for (let j = 0; j < q.count; j++) {
    plte[j * 3] = q.palette[j * 4] ?? 0;
    plte[j * 3 + 1] = q.palette[j * 4 + 1] ?? 0;
    plte[j * 3 + 2] = q.palette[j * 4 + 2] ?? 0;
    alpha[j] = q.palette[j * 4 + 3] ?? 255;
    if ((alpha[j] ?? 255) < 255) last = j;
  }
  const raw = new Uint8Array(h * (w + 1)); // filter byte 0 on every row
  for (let y = 0; y < h; y++) raw.set(q.indices.subarray(y * w, y * w + w), y * (w + 1) + 1);
  const parts = [
    SIGNATURE, chunk('IHDR', ihdr), chunk('PLTE', plte),
    ...(last >= 0 ? [chunk('tRNS', alpha.subarray(0, last + 1))] : []),
    chunk('IDAT', await deflate(raw)), chunk('IEND', new Uint8Array(0)),
  ];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

export const canDeflate = (): boolean => typeof CompressionStream !== 'undefined';

/** zlib (RFC 1950), as PNG needs, with the browser's own compressor. */
export async function browserDeflate(data: Uint8Array): Promise<Uint8Array> {
  const s = new Blob([data as unknown as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
