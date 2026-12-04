import { describe, expect, it } from 'vitest';
import type { SettingField } from '../../components/types';
import { groupFields, rowOf } from './fieldGroups';

type Entry = [string, SettingField];
const F = (o: Record<string, unknown>): SettingField => o as unknown as SettingField;
const TEXT = { key: 'kind', is: ['text'] };
const IMAGE = { key: 'kind', is: ['image'] };
const CUSTOM = { key: 'place', is: ['custom'] };

const LAYER: Entry[] = [
  ['kind', F({ type: 'select', label: 'Type', default: 'image', options: [] })],
  ['image', F({ type: 'image', label: 'Image', default: '', when: IMAGE })],
  ['fit', F({ type: 'select', label: 'Image fit', default: 'cover', options: [], when: IMAGE })],
  ['text', F({ type: 'text', label: 'Text', default: '', when: TEXT })],
  ['fontFamily', F({ type: 'font', label: 'Font', default: 'Inter', when: TEXT })],
  ['fontSize', F({ type: 'slider', label: 'Text size', default: 10, suffix: '% of height', when: TEXT })],
  ['fontWeight', F({ type: 'select', label: 'Weight', default: '700', options: [], when: TEXT })],
  ['color', F({ type: 'color', label: 'Text colour', default: '#fff', when: TEXT })],
  ['align', F({ type: 'select', label: 'Align', default: 'center', options: [], when: TEXT })],
  ['place', F({ type: 'select', label: 'Position', default: 'center', options: [] })],
  ['x', F({ type: 'number', label: 'X', default: 0, suffix: '%', when: CUSTOM })],
  ['w', F({ type: 'number', label: 'Width', default: 100, suffix: '%', when: CUSTOM })],
  ['effect', F({ type: 'select', label: 'Transition', default: 'fade', options: [] })],
  ['delay', F({ type: 'number', label: 'Delay', default: 0, suffix: 's' })],
  ['duration', F({ type: 'number', label: 'Length', default: 0.6, suffix: 's' })],
];

describe('groupFields for repeatable items (carousel set layer)', () => {
  it('keeps type, text, appearance, position and timing settings together', () => {
    const rows = groupFields(LAYER).flatMap((g) => g.clusters.map((c) => [c.name, c.fields.map(([k]) => k)]));
    expect(rows).toEqual([
      ['general', ['kind', 'image']],
      ['text', ['text', 'fontFamily', 'fontSize', 'fontWeight', 'color', 'align']],
      ['media', ['fit']],
      ['position', ['place', 'x', 'w']],
      ['timing', ['effect', 'delay', 'duration']],
    ]);
  });
  it('sorts weight and align as text, and transitions as timing', () => {
    expect(rowOf('fontWeight', F({ type: 'select', label: 'Weight', default: '', options: [] }))).toBe('text');
    expect(rowOf('align', F({ type: 'select', label: 'Align', default: '', options: [] }))).toBe('text');
    expect(rowOf('transition', F({ type: 'select', label: 'Between slides', default: '', options: [] }))).toBe('timing');
  });
});
