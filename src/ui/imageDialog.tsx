import { type KeyboardEvent as ReactKeyboardEvent, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import type { Choice, Dims, ImagePrefs, Preset, Processed } from '@/editor/imageOptions';

export interface PresetInfo { id: Preset; label: string; detail: string }
export interface ImageRequest {
  file: File; type: string; dims: Dims; opaque: boolean;
  /** How many more images follow in this upload. */
  left: number;
  prefs: ImagePrefs;
  presets: readonly PresetInfo[];
  /** The browser can write 256-colour PNGs. */
  canReduce: boolean;
  estimate: (c: Choice) => Promise<Processed>;
}
export interface ImageAnswer extends Choice { forRest: boolean; dontAsk: boolean }

interface Pending { id: number; req: ImageRequest; resolve: (a: ImageAnswer | null) => void; back: HTMLElement | null }
let pending: Pending | null = null;
let seq = 0;
const subs = new Set<() => void>();
const emit = (): void => { subs.forEach((f) => f()); };
const subscribe = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f); }; };

/** The "Add image" popup. Resolves with the choice, or null when cancelled. */
export function askImage(req: ImageRequest): Promise<ImageAnswer | null> {
  if (pending) pending.resolve(null);
  const a = document.activeElement;
  return new Promise<ImageAnswer | null>((resolve) => {
    pending = { id: ++seq, req, resolve, back: a instanceof HTMLElement && a !== document.body ? a : null };
    emit();
  });
}

function finish(a: ImageAnswer | null): void {
  const p = pending;
  if (!p) return;
  pending = null;
  emit();
  p.resolve(a);
  if (p.back && p.back.isConnected) p.back.focus({ preventScroll: true });
}

/** Mount once (main.tsx). */
export function ImageDialogHost() {
  const p = useSyncExternalStore(subscribe, () => pending);
  return p ? <ImageDialog key={p.id} req={p.req} /> : null;
}

const fmt = (b: number): string => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const TYPE_NAME: Record<string, string> = { 'image/png': 'PNG', 'image/jpeg': 'JPG', 'image/webp': 'WebP' };
const clampSide = (n: number): number => Math.min(8000, Math.max(100, Math.round(n) || 100));

function ImageDialog({ req }: { req: ImageRequest }) {
  const id = useId();
  const box = useRef<HTMLFormElement>(null);
  const png = req.type === 'image/png';
  const [preset, setPreset] = useState<Preset>(req.prefs.preset);
  const [jpg, setJpg] = useState(png && req.opaque && req.prefs.jpg);
  const [png8, setPng8] = useState(png && req.canReduce && req.prefs.png8);
  const [side, setSide] = useState(req.prefs.maxSide);
  const [quality, setQuality] = useState(req.prefs.quality);
  const [forRest, setForRest] = useState(false);
  const [dontAsk, setDontAsk] = useState(false);
  const [est, setEst] = useState<Partial<Record<Preset, Processed>>>({});
  // The preview URL lives in an effect, so React's dev double-mount cannot revoke it while it is shown.
  const [url, setUrl] = useState('');
  useEffect(() => {
    const u = URL.createObjectURL(req.file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [req.file]);
  useEffect(() => { box.current?.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.focus(); }, []);

  // The estimated result of every option, encoded in the background.
  useEffect(() => {
    let off = false;
    setEst({});
    const t = setTimeout(() => {
      void (async () => {
        for (const p of req.presets) {
          const r = await req.estimate({ preset: p.id, jpg, png8: png8 && !jpg, maxSide: clampSide(side), quality });
          if (off) return;
          setEst((e) => ({ ...e, [p.id]: r }));
        }
      })();
    }, 150);
    return () => { off = true; clearTimeout(t); };
  }, [req, jpg, png8, side, quality]);

  const answer = (): ImageAnswer => ({
    preset, jpg: png && req.opaque ? jpg : req.prefs.jpg, png8: png ? png8 : req.prefs.png8,
    maxSide: clampSide(side), quality, forRest, dontAsk,
  });
  const onKey = (e: ReactKeyboardEvent<HTMLFormElement>) => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); finish(null); }
  };
  const d = req.dims;
  const stillPng = png && !jpg;

  return (
    <div className="modal-backdrop bn-img-backdrop">
      <form ref={box} className="modal bn-img" role="dialog" aria-modal="true" aria-labelledby={`${id}t`} onKeyDown={onKey}
        onSubmit={(e) => { e.preventDefault(); finish(answer()); }}>
        <h1 id={`${id}t`}>Add image</h1>
        <div className="bn-img-file">
          {url ? <img src={url} alt="" /> : <span className="bn-img-ph" />}
          <div>
            <b title={req.file.name}>{req.file.name}</b>
            <span>{d.width}×{d.height} · {TYPE_NAME[req.type] ?? req.type} · {fmt(req.file.size)}</span>
            {png ? <span>{req.opaque ? 'No transparency' : 'Has transparency'}</span> : null}
          </div>
        </div>

        <fieldset className="bn-img-opts">
          <legend>Size</legend>
          {req.presets.map((p) => {
            const r = est[p.id];
            const text = !r ? '…'
              : r.changed ? `≈ ${fmt(r.blob.size)} · ${r.width}×${r.height}`
              : `${fmt(r.blob.size)} · ${r.width}×${r.height} · no change`;
            return (
              <label key={p.id} className="bn-img-opt" data-selected={preset === p.id}>
                <input type="radio" name={`${id}p`} value={p.id} checked={preset === p.id} onChange={() => setPreset(p.id)} />
                <span className="bn-img-txt"><b>{p.label}</b><small>{p.detail}</small></span>
                <span className="bn-img-est" data-est={p.id} data-changed={r ? String(r.changed) : undefined}>{text}</span>
              </label>
            );
          })}
          {preset === 'custom' && (
            <div className="bn-img-custom">
              <label>
                Longest side
                <input type="number" min={100} max={8000} step={10} value={side} aria-label="Longest side"
                  onChange={(e) => setSide(Number(e.target.value) || 0)} onBlur={() => setSide(clampSide(side))} /> px
              </label>
              <label>
                Quality
                <input type="range" min={30} max={100} step={1} value={quality} aria-label="Quality"
                  onChange={(e) => setQuality(Number(e.target.value))} />
                <code>{quality}%</code>
              </label>
            </div>
          )}
          {stillPng && !png8 ? (
            <p className="bn-img-note">
              Browsers save PNGs without loss, so quality does not apply and only a smaller size helps.
              {req.opaque ? ' Convert to JPG or reduce colours to make it smaller.' : ' Reduce colours to make it smaller and keep the transparency.'}
            </p>
          ) : null}
        </fieldset>

        {png && (
          <label className="check bn-img-check">
            <input type="checkbox" checked={jpg} disabled={!req.opaque} onChange={(e) => setJpg(e.target.checked)} />
            <span>
              Convert to JPG
              <small>{req.opaque ? 'This PNG has no transparency, so a JPG is usually much smaller.' : 'Not available: this PNG has transparent areas.'}</small>
            </span>
          </label>
        )}
        {stillPng && (
          <label className="check bn-img-check">
            <input type="checkbox" checked={png8} disabled={!req.canReduce} onChange={(e) => setPng8(e.target.checked)} />
            <span>
              Reduce colours (256-colour PNG)
              <small>{req.canReduce
                ? 'Keeps transparency. Usually 50–70% smaller; smooth gradients may show slight bands.'
                : 'Not available in this browser.'}</small>
            </span>
          </label>
        )}
        {req.left > 0 && (
          <label className="check bn-img-check">
            <input type="checkbox" checked={forRest} onChange={(e) => setForRest(e.target.checked)} />
            <span>Use for the other {req.left} image{req.left === 1 ? '' : 's'} in this upload</span>
          </label>
        )}
        <label className="check bn-img-check">
          <input type="checkbox" checked={dontAsk} onChange={(e) => setDontAsk(e.target.checked)} />
          <span>Do not ask again<small>New images then use this choice. Turn the popup back on in Banner settings → Images.</small></span>
        </label>

        <div className="modal-actions">
          <button type="button" className="secondary" onClick={() => finish(null)}>Cancel</button>
          <button type="submit" className="primary">Add image</button>
        </div>
      </form>
    </div>
  );
}
