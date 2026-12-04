import { type CSSProperties, type ReactNode, useEffect, useId, useRef, useState, useLayoutEffect, useSyncExternalStore } from 'react';
import { checkRange } from './range';
import type { Paint } from '@/model/types';
import { safeColor } from '@/renderer/css';
import { formatColor, parseColor, toHex } from '@/model/color';
import { ACCEPT_IMAGES } from '../assets';

export type Opt<T extends string> = ReadonlyArray<readonly [T, string]>;
const fmt = (n: number): string => String(Math.round(n * 100) / 100);

/* Collapsible sections and the settings search. Shared by every Section; closed sections are remembered by title. */
const SECTIONS_KEY = 'bannr:closedSections';
const hasStorage = (): boolean => typeof localStorage !== 'undefined';
const closedSections: Set<string> = (() => {
  try {
    const v: unknown = hasStorage() ? JSON.parse(localStorage.getItem(SECTIONS_KEY) ?? '[]') : [];
    return new Set<string>(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set<string>();
  }
})();
let sectionQuery = '';
/** Sections that start closed until the user opens them. */
const DEFAULT_CLOSED: ReadonlySet<string> = new Set(['Fill', 'Stroke', 'Shadow']);
const OPENED_KEY = 'bannr:openedSections';
const openedSections: Set<string> = (() => {
  try {
    const v: unknown = hasStorage() ? JSON.parse(localStorage.getItem(OPENED_KEY) ?? '[]') : [];
    return new Set<string>(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set<string>();
  }
})();
const isOpen = (t: string): boolean => (DEFAULT_CLOSED.has(t) ? openedSections.has(t) : !closedSections.has(t));
const sectionSubs = new Set<() => void>();
function sectionsChanged(): void {
  if (hasStorage()) {
    try {
      localStorage.setItem(SECTIONS_KEY, JSON.stringify([...closedSections]));
      localStorage.setItem(OPENED_KEY, JSON.stringify([...openedSections]));
    } catch { /* storage blocked */ }
  }
  sectionSubs.forEach((f) => f());
}
const subscribeSections = (f: () => void): (() => void) => {
  sectionSubs.add(f);
  return () => { sectionSubs.delete(f); };
};
export function expandAllSections(): void {
  closedSections.clear();
  for (const t of DEFAULT_CLOSED) openedSections.add(t);
  sectionsChanged();
}
export function collapseSections(titles: readonly string[]): void {
  for (const t of titles) if (t) { closedSections.add(t); openedSections.delete(t); }
  sectionsChanged();
}
export function setSectionQuery(q: string): void { sectionQuery = q.trim().toLowerCase(); sectionsChanged(); }

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const open = useSyncExternalStore(subscribeSections, () => isOpen(title));
  const q = useSyncExternalStore(subscribeSections, () => sectionQuery);
  const ref = useRef<HTMLElement>(null);
  const show = open || q !== '';
  // While searching: show only the settings (and sections) that match.
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const titleHit = q === '' || title.toLowerCase().includes(q);
    let any = titleHit;
    const body = root.querySelector(':scope > .psec-body');
    const kids: Element[] = body ? Array.from(body.children) : [];
    const hits = (e: Element): boolean => {
      const labels = Array.from(e.querySelectorAll('[aria-label]')).map((x) => x.getAttribute('aria-label') ?? '').join(' ');
      return ((e.textContent ?? '') + ' ' + labels).toLowerCase().includes(q);
    };
    for (const c of kids) {
      let hit: boolean;
      if (c.hasAttribute('data-cs-group')) {
        // Component settings: search inside each group and row, so a match shows just that setting.
        const head = (c.querySelector(':scope > .cs-head')?.textContent ?? '').toLowerCase();
        const all = titleHit || head.includes(q);
        hit = false;
        for (const box of Array.from(c.querySelectorAll(':scope > .cs-row, :scope > .cs-switch'))) {
          const fields = Array.from(box.querySelectorAll(
            ':scope > [data-cs-field], :scope > .cs-switch-head > [data-cs-field], :scope > .cs-switch-body > [data-cs-field], ' +
            ':scope > .cs-pair > [data-cs-field], :scope > .cs-switch-body > .cs-pair > [data-cs-field]',
          ));
          let boxHit = false;
          for (const f of fields) {
            const h = all || hits(f);
            f.toggleAttribute('data-sq-hide', !h);
            if (h) boxHit = true;
          }
          // A match inside a switch card keeps its on/off switch visible for context.
          if (boxHit) box.querySelector(':scope > .cs-switch-head > [data-cs-field]')?.removeAttribute('data-sq-hide');
          for (const p of Array.from(box.querySelectorAll('.cs-pair'))) {
            p.toggleAttribute('data-sq-hide', !Array.from(p.children).some((x) => !x.hasAttribute('data-sq-hide')));
          }
          const sb = box.querySelector(':scope > .cs-switch-body');
          if (sb) sb.toggleAttribute('data-sq-hide', !Array.from(sb.children).some((x) => !x.hasAttribute('data-sq-hide')));
          box.toggleAttribute('data-sq-hide', !boxHit);
          if (boxHit) hit = true;
        }
      } else hit = titleHit || hits(c);
      c.toggleAttribute('data-sq-hide', !hit);
      if (hit) any = true;
    }
    root.toggleAttribute('data-sq-hide', !any);
  });
  const toggle = () => {
    if (DEFAULT_CLOSED.has(title)) {
      if (open) openedSections.delete(title);
      else openedSections.add(title);
    } else if (open) closedSections.add(title);
    else closedSections.delete(title);
    sectionsChanged();
  };
  return (
    <section ref={ref} className="psec" data-title={title}>
      <h3>
        <button type="button" className="psec-toggle" aria-expanded={show} onClick={toggle}>
          <span className="psec-caret" aria-hidden="true">▾</span>
          {title}
        </button>
      </h3>
      {show ? <div className="psec-body">{children}</div> : null}
    </section>
  );
}

interface NumberFieldProps {
  label: string;
  ariaLabel?: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  /** Adds a slider under the box. On by default for % values that have a min and a max. */
  slider?: boolean;
  /** The slider's accessible name. Default: "<name> slider". */
  sliderLabel?: string;
}

export function NumberField(
  { label, ariaLabel, value, onChange, min, max, step = 1, suffix, slider, sliderLabel }: NumberFieldProps,
) {
  const [text, setText] = useState(fmt(value));
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState('');
  const errorId = useId();
  useEffect(() => { if (!focused) setText(fmt(value)); }, [value, focused]);
  const name = ariaLabel ?? label;
  const lo = min ?? 0;
  const hi = max ?? 0;
  const withSlider = min !== undefined && max !== undefined && hi > lo && (slider ?? suffix === '%');
  const box = (
    <label className="nf">
      <span>{label}</span>
      <input
        type="number"
        aria-label={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        value={text}
        min={min}
        max={max}
        step={step}
        onFocus={() => setFocused(true)}
        onBlur={() => { setFocused(false); setError(''); setText(fmt(value)); }}
        onChange={(e) => {
          const raw = e.target.value;
          setText(raw);
          const n = Number(raw);
          if (raw.trim() === '' || !Number.isFinite(n)) return;
          if (withSlider) {
            // Out of range: explain it and keep the last valid value in the preview.
            const r = checkRange(n, lo, hi, suffix);
            setError(r.ok ? '' : r.message);
            if (r.ok) onChange(r.value);
            return;
          }
          onChange(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n)));
        }}
      />
      {suffix && <em>{suffix}</em>}
    </label>
  );
  if (!withSlider) return box;
  const shown = Math.min(hi, Math.max(lo, value));
  const fill = ((shown - lo) / (hi - lo)) * 100;
  return (
    <div className="pf" data-pct-field="">
      {box}
      <input
        type="range"
        className="pf-range"
        aria-label={sliderLabel ?? `${name} slider`}
        min={lo}
        max={hi}
        step={step}
        value={shown}
        style={{ '--pf-fill': `${fill}%` } as CSSProperties}
        onChange={(e) => { setError(''); onChange(Number(e.target.value)); }}
      />
      <span className="pf-scale" aria-hidden="true">{lo}–{hi}{suffix ?? ''}</span>
      {error && <p id={errorId} className="pf-error" role="alert">{error}</p>}
    </div>
  );
}

/**
 * Colour picker + text box + opacity %. Used by every colour setting (layers, banner, components).
 * At 100% the value stays plain hex; below that it is saved as rgba().
 */
export function ColorField(
  { label, ariaLabel, value, onChange }: { label: string; ariaLabel?: string; value: string; onChange: (c: string) => void },
) {
  const aria = ariaLabel ?? label;
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const parsed = parseColor(value);
  const base = parsed ?? { r: 0, g: 0, b: 0, a: 1 };
  return (
    <div className="cf-wrap">
      <label className="cf">
        <span>{label}</span>
        <input
          type="color"
          aria-label={`${aria} picker`}
          value={toHex(base)}
          onChange={(e) => {
            const n = parseColor(e.target.value);
            // A fully transparent colour becomes visible again when a new colour is picked.
            if (n) onChange(formatColor({ ...n, a: base.a === 0 ? 1 : base.a }));
          }}
        />
        <input
          type="text"
          aria-label={aria}
          spellCheck={false}
          value={text}
          onChange={(e) => {
            const v = e.target.value;
            setText(v);
            if (safeColor(v, '') !== '') onChange(v.trim());
          }}
        />
      </label>
      <NumberField
        label="α"
        ariaLabel={`${aria} opacity`}
        suffix="%"
        min={0}
        max={100}
        value={Math.round(base.a * 100)}
        onChange={(v) => { if (parsed) onChange(formatColor({ ...parsed, a: v / 100 })); }}
      />
    </div>
  );
}

export function SelectField<T extends string>(
  { label, ariaLabel, value, options, onChange }:
  { label: string; ariaLabel?: string; value: T; options: Opt<T>; onChange: (v: T) => void },
) {
  return (
    <label className="sf">
      <span>{label}</span>
      <select aria-label={ariaLabel ?? label} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

type PaintKind = 'none' | 'solid' | 'linear';
type Linear = Extract<Paint, { kind: 'linear' }>;
const WITH_NONE: Opt<PaintKind> = [['none', 'None'], ['solid', 'Solid'], ['linear', 'Gradient']];
const NO_NONE: Opt<PaintKind> = [['solid', 'Solid'], ['linear', 'Gradient']];

export function PaintField(
  { label, value, onChange, allowNone = true }:
  { label: string; value: Paint | undefined; onChange: (p: Paint | undefined) => void; allowNone?: boolean },
) {
  const solid = value?.kind === 'solid' ? value : null;
  const lin: Linear | null = value?.kind === 'linear' ? value : null;
  const kind: PaintKind = value?.kind ?? 'none';
  const base = solid?.color ?? lin?.stops[0]?.color ?? '#f2a902';
  const setStop = (p: Linear, i: number, c: string): Paint => ({
    ...p, stops: p.stops.map((s, j) => (j === i ? { ...s, color: c } : s)),
  });
  return (
    <div className="paint">
      <SelectField
        label={label}
        value={kind}
        options={allowNone ? WITH_NONE : NO_NONE}
        onChange={(k) => {
          if (k === 'none') onChange(undefined);
          else if (k === 'solid') onChange({ kind: 'solid', color: base });
          else onChange({ kind: 'linear', angle: 90, stops: [{ offset: 0, color: base }, { offset: 1, color: '#ffffff' }] });
        }}
      />
      {solid && <ColorField label={`${label} color`} value={solid.color} onChange={(c) => onChange({ kind: 'solid', color: c })} />}
      {lin && (
        <>
          <ColorField label="From" value={lin.stops[0]?.color ?? '#000000'} onChange={(c) => onChange(setStop(lin, 0, c))} />
          <ColorField
            label="To"
            value={lin.stops[lin.stops.length - 1]?.color ?? '#ffffff'}
            onChange={(c) => onChange(setStop(lin, lin.stops.length - 1, c))}
          />
          <NumberField label="Angle" ariaLabel={`${label} angle`} suffix="°" value={lin.angle} onChange={(a) => onChange({ ...lin, angle: a })} />
        </>
      )}
    </div>
  );
}

export function FileButton({ label, onFiles, multiple = false }: { label: string; onFiles: (files: File[]) => void; multiple?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className="secondary small-btn" onClick={() => ref.current?.click()}>{label}</button>
      <input
        ref={ref}
        type="file"
        accept={ACCEPT_IMAGES}
        multiple={multiple}
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
          if (files.length > 0) onFiles(files);
        }}
      />
    </>
  );
}
