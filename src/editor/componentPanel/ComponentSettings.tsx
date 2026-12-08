import { PageField } from './PageField';
import { AssetUrlsContext } from '../assetUrlsContext';
import {
  type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode,
  createContext, useContext, useEffect, useId, useRef, useState,
} from 'react';
import { getComponent } from '@/components/registry';
import { defaultItem, missingSlots, resolveProps } from '@/components/settings';
import type { PropValue, ResolvedItem, SettingField, SlotDefinition } from '@/components/types';
import type { ComponentElement, ComponentPropValue, SlotValue } from '@/model/types';
import { storeImage } from '../assets';
import { fontOptions } from '../fonts/fontOptions';
import { ColorField, FileButton, NumberField, type Opt, Section, SelectField } from '../panels/fields';
import { useEditorStore } from '../store/editorStore';
import { fitToBanner, resetComponentProps, setComponentPreset, setComponentProp, setSlotValues } from './actions';
import { uploadToSlot } from './slotUpload';
import { emptyImageFile } from './emptyImage';
import { useFileDrop } from '../dropFiles';
import { componentWeightKB } from './weight';
import { ComponentFitNotice } from './FitNotice';
import { GroupedFields } from './GroupedFields';
import { finalIndex, insertionIndex, moveTo } from './slotOrder';
import { spanOf } from './fieldGroups';

type Notice = (m: string | null) => void;
type GroupField = Extract<SettingField, { type: 'group' }>;

/** The component's size, so "Empty" makes a transparent PNG that fits it. */
const EmptySize = createContext<{ width: number; height: number }>({ width: 300, height: 250 });
const errText = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** Hidden fields and fields whose "when" condition does not match are not shown. */
export function visibleField(
  f: SettingField, item: Readonly<Record<string, PropValue>>, schema?: Readonly<Record<string, SettingField>>, depth = 0,
): boolean {
  if (f.hidden || (f.when && !f.when.is.includes(String(item[f.when.key])))) return false;
  // Chained conditions: a field also hides when the field it depends on is hidden.
  const parent = f.when && schema ? schema[f.when.key] : undefined;
  // A hidden setting (set by the editor or the component itself) does not hide the settings that depend on it.
  return !parent || parent.hidden === true || depth > 8 || visibleField(parent, item, schema, depth + 1);
}

function ImageControl(
  { label, title, value, onChange, onNotice }:
  { label: string; title?: string; value: string; onChange: (id: string) => void; onNotice: Notice },
) {
  const assets = useEditorStore((s) => s.project?.assets);
  const urls = useContext(AssetUrlsContext);
  const images = Object.values(assets ?? {}).filter((a) => a.kind === 'image');
  const size = useContext(EmptySize);
  const upload = (files: File[]) => {
    const file = files[0];
    if (!file) return;
    storeImage(file).then(
      ({ ref, notes, warnings }) => {
        useEditorStore.getState().update((d) => { d.assets[ref.id] = ref; });
        onChange(ref.id);
        const m = [...notes, ...warnings];
        onNotice(m.length > 0 ? m.join(' ') : null);
      },
      (e: unknown) => onNotice(e instanceof Error ? e.message : String(e)),
    );
  };
  const drop = useFileDrop((f) => upload(f.slice(0, 1)));
  return (
    <div className="slot img-ctl" {...drop}>
      <div className="slot-head"><b>{title ?? label}</b>{value && urls[value] ? <img className="img-thumb" src={urls[value]} alt="" draggable={false} /> : null}<small>{value ? (assets?.[value]?.fileName ?? 'image') : 'none'}</small></div>
      <div className="btn-row">
        <FileButton label="Upload…" onFiles={upload} />
        <button type="button" className="secondary small-btn" aria-label={`Leave ${label} empty`}
          title="Use a transparent PNG the size of this component"
          onClick={() => { emptyImageFile(size.width, size.height).then((f) => upload([f]), (e: unknown) => onNotice(errText(e))); }}>
          Empty
        </button>
        {images.length > 0 && (
          <select aria-label={`Pick an image for ${label}`} value="" onChange={(e) => { if (e.target.value) onChange(e.target.value); }}>
            <option value="">Use an uploaded image…</option>
            {images.map((a) => <option key={a.id} value={a.id}>{a.fileName}</option>)}
          </select>
        )}
        {value ? <button type="button" className="mini" aria-label={`Remove ${label}`} onClick={() => onChange('')}>×</button> : null}
      </div>
    </div>
  );
}

interface ControlProps {
  field: SettingField;
  value: PropValue;
  onChange: (v: PropValue) => void;
  /** Accessible name; nested fields are prefixed, e.g. "Slide 2 · Layer 1 · Text". */
  aria: string;
  /** Item name for nested groups ('' at the top level). */
  prefix: string;
  onNotice: Notice;
  onSelect?: (i: number) => void;
  initial?: number;
}

/** One control per field type: number, slider, color, toggle, select, text, font, date, image, group. */
function FieldControl({ field, value, onChange, aria, prefix, onNotice, onSelect, initial }: ControlProps) {
  const projectFonts = useEditorStore((s) => s.project?.fonts);
  const control = (): ReactNode => {
    switch (field.type) {
      case 'number':
        return (
          <NumberField label={field.label} ariaLabel={aria} value={Number(value)} min={field.min} max={field.max}
            step={field.step} suffix={field.suffix} onChange={onChange} />
        );
      case 'slider':
        return (
          <NumberField label={field.label} ariaLabel={`${aria} value`} sliderLabel={aria} slider value={Number(value)}
            min={field.min ?? 0} max={field.max ?? 100} step={field.step ?? 1} suffix={field.suffix} onChange={onChange} />
        );
      case 'color':
        return <ColorField label={field.label} ariaLabel={aria} value={String(value)} onChange={onChange} />;
      case 'toggle':
        return (
          <label className="check">
            <input type="checkbox" aria-label={aria} checked={value === true} onChange={(e) => onChange(e.target.checked)} />
            {field.label}
          </label>
        );
      case 'page':
        return <PageField label={field.label} ariaLabel={aria} value={String(value)} onChange={onChange} />;
      case 'select':
        return <SelectField label={field.label} ariaLabel={aria} value={String(value)} options={field.options} onChange={onChange} />;
      case 'text':
        return (
          <label className="sf">
            <span>{field.label}</span>
            {field.multiline ? (
              <textarea className="ta" rows={3} aria-label={aria} value={String(value)} maxLength={field.maxLength}
                onChange={(e) => onChange(e.target.value)} />
            ) : (
              <input className="ti" aria-label={aria} value={String(value)} maxLength={field.maxLength}
                onChange={(e) => onChange(e.target.value)} />
            )}
          </label>
        );
      case 'font':
        return <SelectField label={field.label} ariaLabel={aria} value={String(value)} options={fontOptions(projectFonts ?? [], String(value))} onChange={onChange} />;
      case 'date':
        return (
          <label className="sf">
            <span>{field.label}</span>
            <input className="ti" type="datetime-local" aria-label={aria} value={String(value).slice(0, 16)}
              onChange={(e) => onChange(e.target.value)} />
          </label>
        );
      case 'image':
        return <ImageControl label={aria} title={field.label} value={typeof value === 'string' ? value : ''} onChange={onChange} onNotice={onNotice} />;
      case 'group':
        return (
          <GroupEditor field={field} items={Array.isArray(value) ? value : []} onChange={onChange} prefix={prefix}
            onNotice={onNotice} onSelect={onSelect} initial={initial} />
        );
      default: {
        const never: never = field;
        return never;
      }
    }
  };
  return (
    <div className="cs-field" data-cs-field="" data-span={spanOf(field)}>
      {control()}
      {field.help && field.type !== 'group' ? <p className="muted small cs-help">{field.help}</p> : null}
    </div>
  );
}

interface GroupProps {
  field: GroupField;
  items: ResolvedItem[];
  onChange: (items: ResolvedItem[]) => void;
  prefix: string;
  onNotice: Notice;
  onSelect?: (i: number) => void;
  initial?: number;
}

/** A repeatable group: tabs (e.g. slides) or a list (e.g. layers), with add, remove and reorder. */
function GroupEditor({ field, items, onChange, prefix, onNotice, onSelect, initial }: GroupProps) {
  const [sel, setSel] = useState(initial !== undefined && Number.isFinite(initial) ? Math.max(0, initial) : 0);
  const cur = Math.min(sel, Math.max(0, items.length - 1));
  const label = field.itemLabel;
  const name = (i: number): string => (prefix ? `${prefix} · ${label} ${i + 1}` : `${label} ${i + 1}`);
  const pick = (i: number) => { setSel(i); onSelect?.(i); };
  const add = () => {
    if (items.length >= field.max) return;
    onChange([...items, defaultItem(field.fields)]);
    pick(items.length);
  };
  const duplicate = (i: number) => {
    const it = items[i];
    if (!it || items.length >= field.max) return;
    const next = [...items];
    next.splice(i + 1, 0, JSON.parse(JSON.stringify(it)) as ResolvedItem);
    onChange(next);
    pick(i + 1);
  };
  const remove = (i: number) => {
    if (items.length <= field.min) return;
    onChange(items.filter((_, j) => j !== i));
    pick(Math.max(0, i - 1));
  };
  const move = (i: number, by: number) => {
    const j = i + by;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    const [x] = next.splice(i, 1);
    if (x) next.splice(j, 0, x);
    onChange(next);
    pick(j);
  };
  const edit = (i: number, key: string, v: PropValue) => onChange(items.map((it, j) => (j === i ? { ...it, [key]: v } : it)));
  const body = (it: ResolvedItem, i: number) => (
    <div className="grp-fields">
      <GroupedFields
        entries={Object.entries(field.fields).filter(([, f]) => visibleField(f, it, field.fields))}
        all={Object.entries(field.fields)}
        compact
        isOn={(k) => it[k] === true}
        renderField={([k, f]) => (
          <FieldControl key={k} field={f} value={it[k] ?? false} aria={`${name(i)} · ${f.label}`} prefix={name(i)}
            onNotice={onNotice} onChange={(v) => edit(i, k, v)} />
        )}
      />
    </div>
  );
  const lower = label.toLowerCase();

  if (field.layout === 'tabs') {
    const it = items[cur];
    return (
      <div className="grp">
        <div className="grp-tabs" role="tablist" aria-label={field.label}>
          {items.map((_, i) => (
            <button key={i} type="button" role="tab" aria-selected={i === cur} className="grp-tab" onClick={() => pick(i)}>
              {label} {i + 1}
            </button>
          ))}
          {items.length < field.max && (
            <button type="button" className="secondary small-btn" aria-label={`Add ${lower}`} title={`Add ${lower}`} onClick={add}>+ Add {lower}</button>
          )}
        </div>
        {it && (
          <div className="grp-body">
            <div className="grp-actions">
              <button type="button" className="mini" aria-label={`Move ${name(cur)} left`} disabled={cur === 0} onClick={() => move(cur, -1)}>←</button>
              <button type="button" className="mini" aria-label={`Move ${name(cur)} right`} disabled={cur >= items.length - 1}
                onClick={() => move(cur, 1)}>→</button>
              <button type="button" className="mini" aria-label={`Duplicate ${name(cur)}`} disabled={items.length >= field.max}
                onClick={() => duplicate(cur)}>Duplicate</button>
              <button type="button" className="mini grp-remove" aria-label={`Remove ${name(cur)}`} disabled={items.length <= field.min}
                onClick={() => remove(cur)}>Remove</button>
            </div>
            {body(it, cur)}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="grp">
      <span className="grp-label">{field.label}</span>
      {items.length === 0 && <p className="muted small">No {field.label.toLowerCase()} yet.</p>}
      {items.map((it, i) => (
        <details key={i} className="grp-item" open>
          <summary>
            {label} {i + 1}
            {it.kind === 'text' ? (typeof it.text === 'string' ? ` · Text "${String(it.text).slice(0, 18)}"` : ' · Text') : it.kind === 'image' ? ' · Image' : ''}
          </summary>
          <div className="grp-item-body">
            {!field.fixed && (<div className="grp-actions">
              <button type="button" className="mini" aria-label={`Move ${name(i)} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
              <button type="button" className="mini" aria-label={`Move ${name(i)} down`} disabled={i >= items.length - 1}
                onClick={() => move(i, 1)}>↓</button>
              <button type="button" className="mini grp-remove" aria-label={`Remove ${name(i)}`} disabled={items.length <= field.min}
                onClick={() => remove(i)}>×</button>
            </div>)}
            {body(it, i)}
          </div>
        </details>
      ))}
      {!field.fixed && items.length < field.max && (
        <button type="button" className="secondary small-btn" onClick={add}>+ Add {lower}</button>
      )}
    </div>
  );
}

interface SlotProps { el: ComponentElement; slot: SlotDefinition; onNotice: Notice }

function SlotEditor({ el, slot, onNotice }: SlotProps) {
  const assets = useEditorStore((s) => s.project?.assets);
  const urls = useContext(AssetUrlsContext);
  const values = (el.slots[slot.name] ?? []).filter((v) => v.kind === slot.kind);
  const max = slot.max ?? 1;
  const set = (vs: SlotValue[]) => setSlotValues(el.id, slot.name, vs);
  const images = Object.values(assets ?? {}).filter((a) => a.kind === 'image');
  const canAdd = values.length < max;
  const move = (i: number, j: number) => {
    if (j < 0 || j >= values.length) return;
    const next = [...values];
    const [x] = next.splice(i, 1);
    if (x) next.splice(j, 0, x);
    set(next);
  };
  const listRef = useRef<HTMLOListElement>(null);
  const focusNext = useRef<number | null>(null);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const [live, setLive] = useState('');
  const [linkOpen, setLinkOpen] = useState<Set<number>>(() => new Set());
  const toggleLink = (i: number) => setLinkOpen((o) => { const next = new Set(o); if (next.has(i)) next.delete(i); else next.add(i); return next; });
  const hintId = useId();
  const focusPill = (i: number) => listRef.current?.querySelector<HTMLElement>(`[data-slot-pill="${i}"]`)?.focus();
  useEffect(() => {
    const i = focusNext.current;
    if (i === null) return;
    focusNext.current = null;
    focusPill(i);
  });
  const pillName = (v: SlotValue): string =>
    v.kind === 'image' ? (assets?.[v.assetId]?.fileName ?? 'image') : (v.text.trim() || 'Empty text');
  const reorder = (from: number, insertAt: number, viaKeys: boolean) => {
    const to = finalIndex(from, insertAt, values.length);
    const v = values[from];
    if (!v || to === from) return;
    set(moveTo(values, from, insertAt));
    setLive(`${pillName(v)} moved to position ${to + 1} of ${values.length}.`);
    if (viaKeys) focusNext.current = to;
  };
  const removeAt = (i: number) => {
    const v = values[i];
    if (!v) return;
    set(values.filter((_, j) => j !== i));
    setLive(`${pillName(v)} removed.`);
    if (values.length > 1) focusNext.current = Math.min(i, values.length - 2);
  };
  const insertAtPoint = (y: number): number => {
    const pills = Array.from(listRef.current?.querySelectorAll<HTMLElement>(':scope > .slot-pill') ?? []);
    return insertionIndex(pills.map((p) => { const r = p.getBoundingClientRect(); return r.top + r.height / 2; }), y);
  };
  const startDrag = (e: ReactPointerEvent<HTMLLIElement>, i: number) => {
    if (e.button !== 0 || values.length < 2) return;
    if ((e.target as HTMLElement).closest('button, input, select, textarea')) return;
    e.preventDefault();
    e.currentTarget.focus();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ from: i, to: i });
  };
  const moveDrag = (e: ReactPointerEvent<HTMLLIElement>) => {
    if (!drag) return;
    const to = insertAtPoint(e.clientY);
    if (to !== drag.to) setDrag({ from: drag.from, to });
  };
  const endDrag = () => {
    if (!drag) return;
    setDrag(null);
    reorder(drag.from, drag.to, false);
  };
  const dropMark = (i: number): 'before' | 'after' | undefined => {
    if (!drag || drag.to === drag.from || drag.to === drag.from + 1) return undefined;
    if (drag.to === i) return 'before';
    return i === values.length - 1 && drag.to === values.length ? 'after' : undefined;
  };
  // Keys on a focused pill never reach the editor shortcuts (no layer nudge, no layer delete).
  const pillKey = (e: ReactKeyboardEvent<HTMLLIElement>, i: number) => {
    if (e.target !== e.currentTarget) return;
    const back = e.key === 'ArrowUp' || e.key === 'ArrowLeft';
    const fwd = e.key === 'ArrowDown' || e.key === 'ArrowRight';
    if (e.key === 'Escape' && drag) setDrag(null);
    else if ((back || fwd) && e.altKey) reorder(i, back ? i - 1 : i + 2, true);
    else if (back || fwd) focusPill(Math.max(0, Math.min(values.length - 1, i + (back ? -1 : 1))));
    else if (e.key === 'Delete' || e.key === 'Backspace') removeAt(i);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const drop = useFileDrop((files) => {
    if (slot.kind !== 'image') return;
    const room = Math.max(1, max - values.length);
    files.slice(0, room).reduce<Promise<string[]>>(
      (p, f) => p.then((acc) => uploadToSlot(el.id, slot.name, f).then((m) => [...acc, ...m])),
      Promise.resolve([]),
    ).then((msgs) => onNotice(msgs.length > 0 ? msgs.join(' ') : null), (e: unknown) => onNotice(errText(e)));
  });

  return (
    <div className="slot" {...drop}>
      <div className="slot-head">
        <b>{slot.label}</b>
        {slot.required ? <em>required</em> : null}
        <small>{values.length}/{max}</small>
      </div>
      {values.length > 0 && (
        <ol ref={listRef} className="slot-pills" aria-label={`${slot.label}, in order`} data-dragging={drag ? 'true' : undefined}>
          {values.map((v, i) => (
            <li
              key={i}
              className="asset-row slot-pill"
              data-slot-pill={i}
              data-drag={drag?.from === i ? 'true' : undefined}
              data-drop={dropMark(i)}
              tabIndex={0}
              aria-label={`${slot.label} ${i + 1} of ${values.length}: ${pillName(v)}`}
              aria-describedby={values.length > 1 ? hintId : undefined}
              onPointerDown={(e) => startDrag(e, i)}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={() => setDrag(null)}
              onKeyDown={(e) => pillKey(e, i)}
            >
              <span className="slot-grip" aria-hidden="true">⠿</span>
              <span className="slot-num" aria-hidden="true">{i + 1}</span>
              {v.kind === 'image' && urls[v.assetId] ? <img className="slot-thumb" src={urls[v.assetId]} alt="" draggable={false} /> : null}
              {v.kind === 'image' ? (
                <span className="slot-name" title={pillName(v)}>{pillName(v)}</span>
              ) : (
                <input className="ti" aria-label={`${slot.label} ${i + 1}`} value={v.text}
                  onChange={(e) => set(values.map((x, j): SlotValue => (j === i ? { kind: 'text', text: e.target.value } : x)))} />
              )}
              <span className="slot-pill-actions">
                {slot.linkable && v.kind === 'image' ? (
                  <button type="button" className="mini slot-link-btn" aria-label={`Link ${slot.label} ${i + 1}`}
                    aria-pressed={linkOpen.has(i) || (v.url ?? '') !== ''} title="Its own click-through URL" onClick={() => toggleLink(i)}>↗</button>
                ) : null}
                <button type="button" className="mini" aria-label={`Move ${slot.label} ${i + 1} up`} disabled={i === 0}
                  onClick={() => move(i, i - 1)}>↑</button>
                <button type="button" className="mini" aria-label={`Move ${slot.label} ${i + 1} down`} disabled={i >= values.length - 1}
                  onClick={() => move(i, i + 1)}>↓</button>
                <button type="button" className="mini slot-remove" aria-label={`Remove ${slot.label} ${i + 1}`}
                  onClick={() => removeAt(i)}>×</button>
              </span>
              {slot.linkable && v.kind === 'image' && (linkOpen.has(i) || (v.url ?? '') !== '') ? (
                <label className="slot-link" onPointerDown={(e) => e.stopPropagation()}>
                  <span>URL</span>
                  <input type="url" inputMode="url" spellCheck={false} autoComplete="off" className="ti"
                    aria-label={`${slot.label} ${i + 1} click-through URL`} placeholder="Empty: uses the banner's click-through URL"
                    value={v.url ?? ''}
                    onChange={(e) => { const u = e.target.value; set(values.map((x, j): SlotValue => (j === i && x.kind === 'image' ? { ...x, url: u } : x))); }} />
                </label>
              ) : null}
            </li>
          ))}
        </ol>
      )}
      {values.length > 1 && (
        <p id={hintId} className="slot-hint">Drag to reorder, or focus an item and press Alt+↑/↓. Delete removes it.</p>
      )}
      <p className="slot-live" aria-live="polite">{live}</p>
      {canAdd && slot.kind === 'image' && (
        <div className="btn-row slot-add">
          <FileButton
            label="Upload…"
            onFiles={(files) => {
              const file = files[0];
              if (!file) return;
              uploadToSlot(el.id, slot.name, file).then(
                (msgs) => onNotice(msgs.length > 0 ? msgs.join(' ') : null),
                (e: unknown) => onNotice(e instanceof Error ? e.message : String(e)),
              );
            }}
          />
          {images.length > 0 && (
            <select aria-label={`Pick an image for ${slot.label}`} value=""
              onChange={(e) => { if (e.target.value) set([...values, { kind: 'image', assetId: e.target.value }]); }}>
              <option value="">Use an uploaded image…</option>
              {images.map((a) => <option key={a.id} value={a.id}>{a.fileName}</option>)}
            </select>
          )}
        <button type="button" className="secondary small-btn" aria-label={`Empty layer for ${slot.label}`}
          title="Adds a transparent PNG the size of this component, for a layer you want to leave empty"
          onClick={() => {
            emptyImageFile(el.width, el.height).then((f) => uploadToSlot(el.id, slot.name, f)).then(
              (msgs) => onNotice(msgs.length > 0 ? msgs.join(' ') : null),
              (e: unknown) => onNotice(errText(e)),
            );
          }}>
          Empty layer
        </button>
        </div>
      )}
      {canAdd && slot.kind === 'text' && (
        <button type="button" className="secondary small-btn" onClick={() => set([...values, { kind: 'text', text: '' }])}>Add text</button>
      )}
    </div>
  );
}

/** "Component settings" and "Slots" sections, generated from the component's definition. */
export function ComponentSettings({ el }: { el: ComponentElement }) {
  const [notice, setNotice] = useState<string | null>(null);
  const def = getComponent(el.componentType);
  if (!def) {
    return <p className="notice">Unknown component "{el.componentType}". It may come from a newer version of BANNR.</p>;
  }
  const props = resolveProps(def, el.props, el.preset);
  const missing = missingSlots(def, el.slots);
  const ps = def.presetSetting;
  const presetOpts: Opt<string> = (def.presets ?? []).map((p) => [p.id, p.label] as const);
  const presets: Opt<string> = ps ? presetOpts : [['', 'None'], ...presetOpts];
  // With a presetSetting, the picker shows the preset that matches what the layer really uses.
  const presetValue = ((): string => {
    if (!ps) return el.preset ?? '';
    const cur = String(props[ps]);
    const own = def.presets?.find((p) => p.id === el.preset);
    if (own && String(own.props[ps] ?? cur) === cur) return own.id;
    return def.presets?.find((p) => String(p.props[ps]) === cur)?.id ?? def.presets?.[0]?.id ?? '';
  })();

  return (
    <EmptySize.Provider value={{ width: el.width, height: el.height }}>
      <Section title="Component settings">
        <p className="muted small">
          {def.icon} {def.label} · {componentWeightKB(def)} KB code · min {def.minSize.width}×{def.minSize.height}
          {def.capturesPointer ? ' · interactive' : ''}
        </p>
        <button type="button" className="secondary small-btn" title="Make this layer exactly the size of the banner" onClick={() => fitToBanner(el.id)}>Fit to banner</button>
        {def.notice ? <p className="anim-warn" role="note">{def.notice}</p> : null}
        <ComponentFitNotice el={el} />
        {def.presets && def.presets.length > 0 && !def.hidePresetPicker ? (
          <SelectField label="Preset" value={presetValue} options={presets} onChange={(v) => setComponentPreset(el.id, v || null)} />
        ) : null}
        {def.editor === 'layered-slides' ? (
          <LayeredSlidesEditor el={el} layers={props.layers} slides={props.slides} editSlide={props.editSlide}
            schema={def.settingsSchema} onNotice={setNotice} />
        ) : null}
        <GroupedFields
          entries={Object.entries(def.settingsSchema).filter(([k, f]) => k !== ps && !(def.editor === 'layered-slides' && (k === 'layers' || k === 'slides'))
            && visibleField(f, props, def.settingsSchema))}
          all={Object.entries(def.settingsSchema)}
          isOn={(k) => props[k] === true}
          renderField={([k, f]) => {
          const sp = f.type === 'group' ? f.selectProp : undefined;
          return (
            <FieldControl
              key={k}
              field={f}
              value={props[k] ?? false}
              aria={f.label}
              prefix=""
              onNotice={setNotice}
              onChange={(v) => {
                const pid = def.presetFollows === k ? def.presets?.find((x) => x.props[k] === v)?.id : undefined;
                if (pid) setComponentPreset(el.id, pid);
                else setComponentProp(el.id, k, v as ComponentPropValue);
              }}
              onSelect={sp ? (i) => setComponentProp(el.id, sp, i + 1) : undefined}
              initial={sp ? Number(props[sp]) - 1 : undefined}
            />
          );
          }}
        />
        <button type="button" className="secondary small-btn" disabled={Object.keys(el.props).length === 0}
          onClick={() => resetComponentProps(el.id)}>
          Reset to {el.preset ? 'preset' : 'defaults'}
        </button>
        {notice && def.slots.length === 0 && <p className="notice">{notice}</p>}
      </Section>
      {def.slots.length > 0 && (
        <Section title="Slots">
          {missing.length > 0 && <p className="anim-warn">Fill the required slots: {missing.join(', ')}</p>}
          {def.slots.map((s) => <SlotEditor key={s.name} el={el} slot={s} onNotice={setNotice} />)}
          {notice && <p className="notice">{notice}</p>}
        </Section>
      )}
    </EmptySize.Provider>
  );
}

/* ── Carousel Set editor: slide tabs on top; each slide lists every layer as a card with this slide's
   image or text, then the layer's settings. Layer settings are shared: changing them on any slide changes
   that layer on every slide. Adding, removing or moving a layer does it on every slide. ── */
interface LayeredProps {
  el: ComponentElement;
  layers: unknown;
  slides: unknown;
  editSlide: unknown;
  schema: Readonly<Record<string, SettingField>>;
  onNotice: Notice;
}

const asItems = (v: unknown): ResolvedItem[] => (Array.isArray(v) ? (v as ResolvedItem[]) : []);
const cloneItem = (v: ResolvedItem): ResolvedItem => JSON.parse(JSON.stringify(v)) as ResolvedItem;

function newLayerId(taken: ReadonlySet<string>): string {
  for (let n = 0; ; n++) {
    const id = `L${Date.now().toString(36)}${n.toString(36)}`;
    if (!taken.has(id)) return id;
  }
}

function LayeredSlidesEditor({ el, layers: rawLayers, slides: rawSlides, editSlide, schema, onNotice }: LayeredProps) {
  const lf = schema.layers;
  const sf = schema.slides;
  const cf = sf && sf.type === 'group' ? sf.fields.content : undefined;
  if (!lf || lf.type !== 'group' || !sf || sf.type !== 'group' || !cf || cf.type !== 'group') return null;
  const layers = asItems(rawLayers);
  const slides = asItems(rawSlides);
  const n = slides.length;
  const cur = Math.min(Math.max(0, Math.round(Number(editSlide)) - 1), Math.max(0, n - 1));
  const contentAt = (i: number): ResolvedItem[] => asItems(slides[i]?.content);

  const put = (key: string, v: unknown) => setComponentProp(el.id, key, v as ComponentPropValue);
  const pick = (i: number) => put('editSlide', i + 1);
  const setSlides = (next: ResolvedItem[]) => put('slides', next);
  const setLayers = (next: ResolvedItem[]) => put('layers', next);

  const addSlide = () => {
    if (n >= sf.max) return;
    setSlides([...slides, { content: [] } as unknown as ResolvedItem]);
    pick(n);
  };
  const duplicateSlide = (i: number) => {
    const s = slides[i];
    if (!s || n >= sf.max) return;
    const next = [...slides];
    next.splice(i + 1, 0, cloneItem(s));
    setSlides(next);
    pick(i + 1);
  };
  const removeSlide = (i: number) => {
    if (n <= sf.min) return;
    setSlides(slides.filter((_, j) => j !== i));
    pick(Math.max(0, i - 1));
  };
  const moveSlide = (i: number, by: number) => {
    const j = i + by;
    if (j < 0 || j >= n) return;
    const next = [...slides];
    const [x] = next.splice(i, 1);
    if (x) next.splice(j, 0, x);
    setSlides(next);
    pick(j);
  };

  const addLayer = () => {
    if (layers.length >= lf.max) return;
    const taken = new Set<string>();
    for (const l of layers) taken.add(String(l.lid ?? ''));
    for (const s of [...slides, ...asItems(el.props.slides)]) for (const c of asItems(s.content)) taken.add(String(c.lid ?? ''));
    setLayers([...layers, { lid: newLayerId(taken) }]);
  };
  const removeLayer = (j: number) => {
    if (layers.length <= lf.min) return;
    setLayers(layers.filter((_, k) => k !== j));
  };
  const moveLayer = (j: number, by: number) => {
    const k = j + by;
    if (k < 0 || k >= layers.length) return;
    const next = [...layers];
    const [x] = next.splice(j, 1);
    if (x) next.splice(k, 0, x);
    setLayers(next);
  };
  const editLayer = (j: number, k: string, v: PropValue) =>
    setLayers(layers.map((l, x) => (x === j ? { ...l, [k]: v } : l)));
  const editContent = (i: number, j: number, k: string, v: PropValue) =>
    setSlides(slides.map((s, x) => (x === i
      ? ({ ...s, content: contentAt(i).map((c, y) => (y === j ? { ...c, [k]: v } : c)) } as unknown as ResolvedItem)
      : s)));

  const card = (l: ResolvedItem, j: number) => {
    const name = `Layer ${j + 1}`;
    const c: ResolvedItem = contentAt(cur)[j] ?? {};
    const contentEntries = Object.entries(cf.fields).filter(([, f]) => visibleField(f, c, cf.fields));
    const layerEntries = Object.entries(lf.fields).filter(([, f]) => visibleField(f, l, lf.fields));
    return (
      <details key={String(l.lid ?? j)} className="grp-item set-layer" data-layer={j} open>
        <summary>{name} · {l.kind === 'text' ? 'Text' : 'Image'}</summary>
        <div className="grp-item-body">
          <div className="grp-actions">
            <button type="button" className="mini" aria-label={`Move ${name} up`} disabled={j === 0} onClick={() => moveLayer(j, -1)}>↑</button>
            <button type="button" className="mini" aria-label={`Move ${name} down`} disabled={j >= layers.length - 1}
              onClick={() => moveLayer(j, 1)}>↓</button>
            <button type="button" className="mini grp-remove" aria-label={`Remove ${name}`} disabled={layers.length <= lf.min}
              onClick={() => removeLayer(j)}>×</button>
          </div>
          <div className="grp-fields">
            <div className="cs-group set-content" data-cs-group="content">
              <div className="cs-row" data-cs-row="content">
                {contentEntries.map(([k, f]) => (
                  <FieldControl key={k} field={f} value={c[k] ?? ''} aria={`Slide ${cur + 1} · ${name} · ${f.label}`}
                    prefix={`Slide ${cur + 1} · ${name}`} onNotice={onNotice} onChange={(v) => editContent(cur, j, k, v)} />
                ))}
              </div>
            </div>
            <GroupedFields
              entries={layerEntries}
              all={Object.entries(lf.fields)}
              compact
              isOn={(k) => l[k] === true}
              renderField={([k, f]) => (
                <FieldControl key={k} field={f} value={l[k] ?? false} aria={`${name} · ${f.label}`} prefix={name}
                  onNotice={onNotice} onChange={(v) => editLayer(j, k, v)} />
              )}
            />
          </div>
        </div>
      </details>
    );
  };

  return (
    <div className="grp set-editor" data-set-editor="">
      <div className="grp-tabs" role="tablist" aria-label="Slides">
        {slides.map((_, i) => (
          <button key={i} type="button" role="tab" aria-selected={i === cur} className="grp-tab" onClick={() => pick(i)}>
            Slide {i + 1}
          </button>
        ))}
        {n < sf.max && (
          <button type="button" className="secondary small-btn" aria-label="Add slide" title="Add slide" onClick={addSlide}>+ Add slide</button>
        )}
      </div>
      {n > 0 && (
        <div className="grp-body">
          <div className="grp-actions">
            <button type="button" className="mini" aria-label={`Move Slide ${cur + 1} left`} disabled={cur === 0}
              onClick={() => moveSlide(cur, -1)}>←</button>
            <button type="button" className="mini" aria-label={`Move Slide ${cur + 1} right`} disabled={cur >= n - 1}
              onClick={() => moveSlide(cur, 1)}>→</button>
            <button type="button" className="mini" aria-label={`Duplicate Slide ${cur + 1}`} disabled={n >= sf.max}
              onClick={() => duplicateSlide(cur)}>Duplicate</button>
            <button type="button" className="mini grp-remove" aria-label={`Remove Slide ${cur + 1}`} disabled={n <= sf.min}
              onClick={() => removeSlide(cur)}>Remove</button>
          </div>
          <label className="sf url-field set-slide-url">
            <span>Slide {cur + 1} URL</span>
            <input className="ti" type="url" inputMode="url" spellCheck={false} autoComplete="off"
              aria-label={`Slide ${cur + 1} click-through URL`} placeholder="Empty: uses the banner's click-through URL"
              value={String(slides[cur]?.url ?? '')}
              onChange={(e) => { const u = e.target.value; setSlides(slides.map((s, x) => (x === cur ? ({ ...s, url: u } as unknown as ResolvedItem) : s))); }} />
          </label>
          <div className="set-layers">
            <span className="grp-label">Layers</span>
            <p className="muted small set-note">
              Each layer runs across every slide. Its settings apply on all slides; the image or text is for Slide {cur + 1}.
            </p>
            {layers.map((l, j) => card(l, j))}
            {layers.length < lf.max && (
              <button type="button" className="secondary small-btn" onClick={addLayer}>+ Add layer</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
