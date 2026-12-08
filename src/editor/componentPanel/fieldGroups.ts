import type { SettingField } from '../../components/types';

/** Headed sections, always in this order, so every component's settings read the same way. */
export type SectionId = 'general' | 'items' | 'text' | 'appearance' | 'position' | 'navigation' | 'timing' | 'label' | 'interaction';
/** Rows inside a section. Every row starts on a new line. */
export type RowId =
  | 'general' | 'items' | 'text' | 'media' | 'fill' | 'stroke' | 'shadow' | 'position' | 'nav' | 'timing' | 'label' | 'interaction';

const SECTION_OF: Record<RowId, SectionId> = {
  general: 'general', items: 'items', text: 'text', media: 'appearance', fill: 'appearance', stroke: 'appearance',
  shadow: 'appearance', position: 'position', nav: 'navigation', timing: 'timing', label: 'label', interaction: 'interaction',
};
const ORDER: readonly SectionId[] = ['general', 'items', 'text', 'appearance', 'position', 'navigation', 'timing', 'label', 'interaction'];
export const SECTION_TITLE: Record<SectionId, string> = {
  general: '', items: '', text: 'Text', appearance: 'Appearance', position: 'Position',
  navigation: 'Navigation', timing: 'Timing', label: 'Label', interaction: 'Interaction',
};

/** First match wins. Tested against the key (split into words), the label and the unit. */
const RULES: ReadonlyArray<readonly [RowId, RegExp]> = [
  ['shadow', /shadow/],
  ['stroke', /stroke|border|outline/],
  ['nav', /arrow|\bdots?\b|pagination|indicator|\bbullets?\b/],
  ['label', /\blabel\b|caption/],
  ['media', /\bfit\b|product size|item scale|\bscale\b/],
  ['fill', /\bfill\b|background|\bbg\b/],
  ['position', /position|\bpos\b|drag to|movement size|offset|\bx\b|\by\b/],
  ['timing', /duration|delay|pause|repeat|easing|speed|interval|stops? after|appear after|transition|\beffect\b|auto[- ]?advance|autoplay|\bloops?\b|\bseconds\b/],
  ['interaction', /ripple|\bhint\b|\btap\b|landing|click|hover|\bhide\b|\bshow\b|backup|\bauto\b/],
  ['text', /font|\btext\b|headline|title|\bweight\b|\balign/],
];

const words = (key: string): string =>
  key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase();

/** The row a setting belongs to, worked out from its key, label and unit. */
export function rowOf(key: string, f: SettingField): RowId {
  if (f.type === 'group') return 'items';
  // A setting can choose its row (e.g. Lens glow sits with Lens shadow).
  if (f.row !== undefined && Object.prototype.hasOwnProperty.call(SECTION_OF, f.row)) return f.row as RowId;
  const secs = (f.type === 'number' || f.type === 'slider') && f.suffix === 's' ? ' seconds' : '';
  const s = `${words(key)} ${f.label.toLowerCase()}${secs}`;
  for (const [row, re] of RULES) if (re.test(s)) return row;
  return 'general';
}

/** Compact layout (repeatable items): a section with a single setting joins the untitled top block, if it comes right after it. */
export function compactGroups(groups: readonly FieldGroup[]): FieldGroup[] {
  const out: FieldGroup[] = [];
  for (const g of groups) {
    const prev = out[out.length - 1];
    const last = prev?.clusters[prev.clusters.length - 1];
    const only = g.clusters.length === 1 ? g.clusters[0] : undefined;
    if (prev && prev.id === 'general' && last && last.kind === 'row' && only && only.kind === 'row' && only.fields.length === 1) {
      out[out.length - 1] = { ...prev, clusters: [...prev.clusters.slice(0, -1), { ...last, fields: [...last.fields, ...only.fields] }] };
    } else out.push(g);
  }
  // A single section inside an item needs no heading.
  if (out.length === 1 && out[0]) out[0] = { ...out[0], title: '' };
  return out;
}

/** Wide or tall settings take the whole row, so the fields side by side line up. */
export function spanOf(f: SettingField): 'half' | 'full' {
  if (f.type === 'color' || f.type === 'image' || f.type === 'group' || f.type === 'toggle') return 'full';
  if (f.type === 'text' && f.multiline) return 'full';
  return 'half';
}

/** A single setting, or a pair that always shares a line (X with Y, W with H, Width with Height). */
export type Laid = { kind: 'one'; entry: Entry } | { kind: 'pair'; a: Entry; b: Entry };
const AXES: ReadonlyArray<readonly [string, string]> = [['x', 'y'], ['w', 'h'], ['width', 'height']];
function axisOf(label: string): { base: string; first: boolean; pair: number } | null {
  const l = label.trim().toLowerCase();
  for (let p = 0; p < AXES.length; p++) {
    const ax = AXES[p];
    if (!ax) continue;
    for (const [word, first] of [[ax[0], true], [ax[1], false]] as const) {
      if (l === word) return { base: '', first, pair: p };
      if (l.endsWith(' ' + word)) return { base: l.slice(0, -word.length - 1), first, pair: p };
    }
  }
  return null;
}
/** Keeps every X next to its Y (moving the Y up if needed). Only short fields are paired. */
export function pairUp(fields: readonly Entry[]): Laid[] {
  const used = new Set<number>();
  const out: Laid[] = [];
  fields.forEach((e, i) => {
    if (used.has(i)) return;
    const ax = axisOf(e[1].label);
    if (ax && ax.first && spanOf(e[1]) === 'half') {
      const j = fields.findIndex((g, k) => {
        if (k <= i || used.has(k) || spanOf(g[1]) !== 'half') return false;
        const b = axisOf(g[1].label);
        return !!b && !b.first && b.base === ax.base && b.pair === ax.pair;
      });
      const partner = j === -1 ? undefined : fields[j];
      if (partner) { used.add(j); out.push({ kind: 'pair', a: e, b: partner }); return; }
    }
    out.push({ kind: 'one', entry: e });
  });
  return out;
}

type Entry = [string, SettingField];
/** A row of fields, or a switch card: an on/off setting (first) and the settings it controls. */
export interface FieldCluster { id: string; kind: 'row' | 'switch'; name: string; fields: Entry[] }
export interface FieldGroup { id: SectionId; title: string; clusters: FieldCluster[] }

interface Spot { id: string; kind: 'row' | 'switch'; name: string; section: SectionId }

/**
 * Sections in a fixed order; inside them, clusters in the order they first appear.
 * A setting shown only when an on/off setting is on joins that setting's switch card.
 * A setting shown for another choice stays with it unless its own name says otherwise.
 */
export function groupFields(entries: ReadonlyArray<Entry>, all: ReadonlyArray<Entry> = entries): FieldGroup[] {
  const byKey = new Map<string, SettingField>([...all, ...entries]);
  const own = new Map<string, RowId>();
  for (const [k, f] of entries) own.set(k, rowOf(k, f));
  const rowAt = (k: string): RowId => own.get(k) ?? 'general';

  const toggleAbove = (k: string): string | undefined => {
    let cur = byKey.get(k)?.when?.key;
    for (let d = 0; cur !== undefined && d < 8; d++) {
      const f = byKey.get(cur);
      if (!f) return undefined;
      if (f.type === 'toggle') return cur;
      cur = f.when?.key;
    }
    return undefined;
  };
  const above = new Map<string, string | undefined>();
  for (const [k] of entries) above.set(k, toggleAbove(k));
  const heads = new Set<string>();
  // From the full list: a switch keeps its card while it is off and its settings are hidden.
  for (const [k] of all) { const t = toggleAbove(k); if (t !== undefined) heads.add(t); }

  const spots = new Map<string, Spot>();
  const spotOf = (k: string, depth = 0): Spot => {
    const known = spots.get(k);
    if (known) return known;
    const sw = above.get(k) ?? (heads.has(k) ? k : undefined);
    let s: Spot;
    if (sw !== undefined) {
      s = { id: `switch:${sw}`, kind: 'switch', name: sw, section: SECTION_OF[rowAt(sw)] };
    } else {
      const parent = byKey.get(k)?.when?.key;
      if (parent !== undefined && parent !== k && byKey.has(parent) && rowAt(k) === 'general' && depth < 8) {
        s = spotOf(parent, depth + 1);
      } else {
        const row = rowAt(k);
        s = { id: `row:${row}`, kind: 'row', name: row, section: SECTION_OF[row] };
      }
    }
    spots.set(k, s);
    return s;
  };

  const groups: FieldGroup[] = [];
  for (const entry of entries) {
    const s = spotOf(entry[0]);
    let g = groups.find((x) => x.id === s.section);
    if (!g) { g = { id: s.section, title: SECTION_TITLE[s.section], clusters: [] }; groups.push(g); }
    let c = g.clusters.find((x) => x.id === s.id);
    if (!c) { c = { id: s.id, kind: s.kind, name: s.name, fields: [] }; g.clusters.push(c); }
    c.fields.push(entry);
  }
  // The on/off setting always heads its card.
  for (const g of groups) {
    for (const c of g.clusters) {
      if (c.kind !== 'switch') continue;
      const i = c.fields.findIndex(([k]) => k === c.name);
      if (i > 0) { const [h] = c.fields.splice(i, 1); if (h) c.fields.unshift(h); }
    }
  }
  return groups.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
}
