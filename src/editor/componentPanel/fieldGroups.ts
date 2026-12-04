import type { SettingField } from '../../components/types';

/** Headed groups in the component settings panel. */
export type GroupId = 'general' | 'appearance' | 'text' | 'position' | 'timing' | 'label' | 'behaviour' | 'items';
/** Rows inside a group. Every row starts on a new line. */
export type RowId =
  | 'general' | 'fill' | 'stroke' | 'shadow' | 'text' | 'position' | 'timing' | 'label' | 'ripple' | 'behaviour' | 'items';

const GROUP_OF: Record<RowId, GroupId> = {
  general: 'general', fill: 'appearance', stroke: 'appearance', shadow: 'appearance', text: 'text',
  position: 'position', timing: 'timing', label: 'label', ripple: 'behaviour', behaviour: 'behaviour', items: 'items',
};
export const GROUP_TITLE: Record<GroupId, string> = {
  general: '', appearance: 'Appearance', text: 'Text', position: 'Position', timing: 'Timing',
  label: 'Label', behaviour: 'Behaviour', items: '',
};

/** First match wins. Tested against the key (split into words) and the label. */
const RULES: ReadonlyArray<readonly [RowId, RegExp]> = [
  ['shadow', /shadow/],
  ['stroke', /stroke|border|outline/],
  ['ripple', /ripple/],
  ['label', /\blabel\b|caption/],
  ['fill', /\bfill\b|background|\bbg\b/],
  ['position', /position|\bpos\b|drag to|movement size|offset|\bx\b|\by\b/],
  ['timing', /duration|delay|pause|repeat|easing|speed|interval|stop after|appear after|transition|\beffect\b|\bloops?\b|\bseconds\b/],
  ['text', /font|\btext\b|headline|title|\bweight\b|\balign/],
  ['behaviour', /\bhide\b|\bshow\b|backup|\bauto/],
];

const words = (key: string): string =>
  key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase();

/** The row a setting belongs to, worked out from its key, label and unit. */
export function rowOf(key: string, f: SettingField): RowId {
  if (f.type === 'group') return 'items';
  const secs = (f.type === 'number' || f.type === 'slider') && f.suffix === 's' ? ' seconds' : '';
  const s = `${words(key)} ${f.label.toLowerCase()}${secs}`;
  for (const [row, re] of RULES) if (re.test(s)) return row;
  return 'general';
}

export interface FieldRow { id: RowId; fields: Array<[string, SettingField]> }
export interface FieldGroup { id: GroupId; title: string; rows: FieldRow[] }

/**
 * Puts related settings together. Groups and rows keep the order in which they first appear;
 * a setting that only shows for another setting (`when`) stays with it unless its own name says otherwise.
 */
export function groupFields(entries: ReadonlyArray<[string, SettingField]>): FieldGroup[] {
  const own = new Map<string, RowId>();
  for (const [k, f] of entries) own.set(k, rowOf(k, f));
  const groups: FieldGroup[] = [];
  for (const [k, f] of entries) {
    let row: RowId = own.get(k) ?? 'general';
    const parent = f.when ? own.get(f.when.key) : undefined;
    if (row === 'general' && parent) row = parent;
    const gid = GROUP_OF[row];
    let g = groups.find((x) => x.id === gid);
    if (!g) { g = { id: gid, title: GROUP_TITLE[gid], rows: [] }; groups.push(g); }
    let r = g.rows.find((x) => x.id === row);
    if (!r) { r = { id: row, fields: [] }; g.rows.push(r); }
    r.fields.push([k, f]);
  }
  return groups;
}
