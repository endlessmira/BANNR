/** Size of an empty layer: whole pixels, at least 1 and at most 4096 per side. */
export function emptyImageSize(width: number, height: number): { width: number; height: number } {
  const c = (v: number): number => Math.min(4096, Math.max(1, Math.round(Number.isFinite(v) ? v : 1)));
  return { width: c(width), height: c(height) };
}

/** The file name of an empty layer, e.g. empty-480x480.png. */
export function emptyImageName(width: number, height: number): string {
  const s = emptyImageSize(width, height);
  return `empty-${s.width}x${s.height}.png`;
}

/** A fully transparent PNG the size of the component. */
export function emptyImageFile(width: number, height: number): Promise<File> {
  const { width: w, height: h } = emptyImageSize(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) { reject(new Error('Could not create an empty image.')); return; }
      resolve(new File([blob], emptyImageName(w, h), { type: 'image/png' }));
    }, 'image/png');
  });
}
