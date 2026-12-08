import { askImage, type PresetInfo } from '@/ui/imageDialog';
import { compressImage } from './compress';
import { browserDeflate, canDeflate, encodePng8, quantize } from './png8';

export type Preset = 'original' | 'recommended' | 'smaller' | 'smallest' | 'custom';
export interface Dims { width: number; height: number }
/** jpg: opaque PNGs become JPG. png8: PNGs that stay PNG get 256 colours (keeps transparency). */
export interface Choice { preset: Preset; jpg: boolean; png8: boolean; maxSide: number; quality: number }
export interface ImagePrefs extends Choice { ask: boolean }
export interface Processed { blob: Blob; width: number; height: number; changed: boolean; name: string }

/** Remembered in this browser: whether to ask, and the last choice. */
export const PREFS_KEY = 'bannr:imageOptions';
const PRESETS: readonly Preset[] = ['original', 'recommended', 'smaller', 'smallest', 'custom'];
const DEFAULTS: ImagePrefs = { ask: true, preset: 'recommended', jpg: true, png8: false, maxSide: 1920, quality: 82 };
const ENCODABLE: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];
export const PRESET_LABEL: Record<Preset, string> = {
  original: 'Original', recommended: 'Recommended', smaller: 'Smaller', smallest: 'Smallest', custom: 'Custom',
};

const clampN = (v: unknown, lo: number, hi: number, d: number): number => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : d;
};
function clean(v: Partial<ImagePrefs>): ImagePrefs {
  return {
    ask: v.ask !== false,
    preset: PRESETS.includes(v.preset as Preset) ? (v.preset as Preset) : DEFAULTS.preset,
    jpg: v.jpg !== false,
    png8: v.png8 === true,
    maxSide: clampN(v.maxSide, 100, 8000, DEFAULTS.maxSide),
    quality: clampN(v.quality, 30, 100, DEFAULTS.quality),
  };
}
const hasStorage = (): boolean => typeof localStorage !== 'undefined';
export function loadPrefs(): ImagePrefs {
  if (!hasStorage()) return { ...DEFAULTS };
  try {
    const v: unknown = JSON.parse(localStorage.getItem(PREFS_KEY) ?? 'null');
    return clean(typeof v === 'object' && v !== null ? (v as Partial<ImagePrefs>) : {});
  } catch {
    return { ...DEFAULTS };
  }
}
const subs = new Set<() => void>();
export function savePrefs(p: Partial<ImagePrefs>): void {
  const next = clean({ ...loadPrefs(), ...p });
  if (hasStorage()) { try { localStorage.setItem(PREFS_KEY, JSON.stringify(next)); } catch { /* storage blocked */ } }
  subs.forEach((f) => f());
}
export const subscribePrefs = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const prefsSnapshot = (): string => (hasStorage() ? (localStorage.getItem(PREFS_KEY) ?? '') : '');

/** Longest side and quality (0–1) of each option. `limit` = 2× the largest banner side. */
export function presetSettings(preset: Preset, limit: number, custom: { maxSide: number; quality: number }): { maxSide: number; quality: number } {
  switch (preset) {
    case 'original': return { maxSide: Infinity, quality: 0.92 };
    case 'recommended': return { maxSide: limit, quality: 0.82 };
    case 'smaller': return { maxSide: limit, quality: 0.7 };
    case 'smallest': return { maxSide: Math.max(480, Math.round(limit / 2)), quality: 0.6 };
    default: return { maxSide: custom.maxSide, quality: custom.quality / 100 };
  }
}

export function targetSize(d: Dims, maxSide: number): Dims {
  const s = Math.min(1, maxSide / Math.max(d.width, d.height, 1));
  return { width: Math.max(1, Math.round(d.width * s)), height: Math.max(1, Math.round(d.height * s)) };
}

export const jpgName = (name: string): string => name.replace(/\.[^.]*$/, '') + '.jpg';

function presetList(limit: number): PresetInfo[] {
  const smallest = presetSettings('smallest', limit, DEFAULTS).maxSide;
  return [
    { id: 'original', label: 'Original', detail: 'Full size' },
    { id: 'recommended', label: 'Recommended', detail: `Longest side ${limit} px (sharp on high-res screens) · quality 82%` },
    { id: 'smaller', label: 'Smaller', detail: `Longest side ${limit} px · quality 70%` },
    { id: 'smallest', label: 'Smallest', detail: `Longest side ${smallest} px · quality 60%` },
    { id: 'custom', label: 'Custom', detail: 'Your own longest side and quality' },
  ];
}

/** True if any pixel is not fully opaque (checked on a copy at most 1024 px wide). */
export async function hasTransparency(file: Blob): Promise<boolean> {
  try {
    const bmp = await createImageBitmap(file);
    const s = Math.min(1, 1024 / Math.max(bmp.width, bmp.height, 1));
    const w = Math.max(1, Math.round(bmp.width * s));
    const h = Math.max(1, Math.round(bmp.height * s));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return true;
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const d = ctx.getImageData(0, 0, w, h).data;
    for (let i = 3; i < d.length; i += 4) if ((d[i] ?? 255) < 255) return true;
    return false;
  } catch {
    return true;
  }
}

async function draw(file: Blob, w: number, h: number, white: boolean): Promise<HTMLCanvasElement | null> {
  try {
    const bmp = await createImageBitmap(file);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    if (white) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    return c;
  } catch {
    return null;
  }
}

async function encode(file: Blob, w: number, h: number, type: string, quality: number): Promise<Blob | null> {
  const c = await draw(file, w, h, type === 'image/jpeg');
  if (!c) return null;
  return new Promise<Blob | null>((res) => c.toBlob((b) => res(b), type, quality));
}

/** 256-colour PNG at w×h (keeps transparency). */
async function encodeReduced(file: Blob, w: number, h: number): Promise<Blob | null> {
  try {
    const c = await draw(file, w, h, false);
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return null;
    const bytes = await encodePng8(w, h, quantize(ctx.getImageData(0, 0, w, h).data), browserDeflate);
    return new Blob([bytes as unknown as BlobPart], { type: 'image/png' });
  } catch {
    return null;
  }
}

/** Applies a choice. Falls back to the original file if the result would not be smaller. */
export async function applyChoice(file: File, type: string, dims: Dims, limit: number, c: Choice, opaque: boolean): Promise<Processed> {
  const toJpg = c.jpg && type === 'image/png' && opaque;
  const png8 = !toJpg && c.png8 && type === 'image/png' && canDeflate();
  const keep: Processed = { blob: file, width: dims.width, height: dims.height, changed: false, name: file.name };
  // Recommended = what BANNR always did on upload.
  if (c.preset === 'recommended' && !toJpg && !png8) return { ...(await compressImage(file, type, dims, limit)), name: file.name };
  if (c.preset === 'original' && !toJpg && !png8) return keep;
  const { maxSide, quality } = presetSettings(c.preset, limit, c);
  const t = targetSize(dims, maxSide);
  const out = toJpg ? 'image/jpeg' : type;
  const blob = png8 ? await encodeReduced(file, t.width, t.height) : await encode(file, t.width, t.height, out, quality);
  if (!blob || blob.type !== out) return keep;
  if (blob.size >= file.size && t.width === dims.width && t.height === dims.height) return keep;
  return { blob, width: t.width, height: t.height, changed: true, name: toJpg ? jpgName(file.name) : file.name };
}

/** One upload of several files: "use for the other images" applies the same choice to the rest. */
export interface Batch { total: number; done: number; choice: Choice | null }
export const imageBatch = (total: number): Batch => ({ total, done: 0, choice: null });

/**
 * Asks how to add an image (unless turned off), then compresses it. Null = the user cancelled.
 * GIF, SVG and the generated "Empty layer" PNG are never asked about.
 */
export async function processImage(file: File, type: string, dims: Dims, limit: number, batch?: Batch): Promise<Processed | null> {
  if (!ENCODABLE.includes(type) || /^empty-\d+x\d+\.png$/.test(file.name)) {
    return { ...(await compressImage(file, type, dims, limit)), name: file.name };
  }
  const left = batch ? Math.max(0, batch.total - batch.done - 1) : 0;
  if (batch) batch.done++;
  const prefs = loadPrefs();
  const opaque = type === 'image/png' ? !(await hasTransparency(file)) : false;
  let choice: Choice | null = batch?.choice ?? (prefs.ask ? null : prefs);
  if (!choice) {
    const r = await askImage({
      file, type, dims, opaque, left, prefs, presets: presetList(limit), canReduce: canDeflate(),
      estimate: (c) => applyChoice(file, type, dims, limit, c, opaque),
    });
    if (!r) return null;
    choice = { preset: r.preset, jpg: r.jpg, png8: r.png8, maxSide: r.maxSide, quality: r.quality };
    savePrefs({ ...choice, ask: !r.dontAsk });
    if (r.forRest && batch) batch.choice = choice;
  }
  return applyChoice(file, type, dims, limit, choice, opaque);
}
