import { describe, expect, it } from 'vitest';
import type { SettingField } from '../../components/types';
import { compactGroups, groupFields } from './fieldGroups';

type Entry = [string, SettingField];
const F = (o: Record<string, unknown>): SettingField => o as unknown as SettingField;

describe('compactGroups', () => {
  it('moves a single-setting section into the row before it', () => {
    const layer: Entry[] = [
      ['kind', F({ type: 'select', label: 'Type', default: 'image', options: [] })],
      ['image', F({ type: 'image', label: 'Image', default: '' })],
      ['fit', F({ type: 'select', label: 'Image fit', default: 'cover', options: [] })],
      ['place', F({ type: 'select', label: 'Position', default: 'center', options: [] })],
      ['w', F({ type: 'number', label: 'Width', default: 100, suffix: '%', when: { key: 'place', is: ['center', 'custom'] } })],
    ];
    const out = compactGroups(groupFields(layer)).map((g) => [g.id, g.clusters.map((c) => c.fields.map(([k]) => k))]);
    expect(out).toEqual([
      ['general', [['kind', 'image', 'fit']]],
      ['position', [['place', 'w']]],
    ]);
  });
  it('leaves switch cards and larger sections alone', () => {
    const ARROWS = { key: 'arrows', is: ['true'] };
    const entries: Entry[] = [
      ['style', F({ type: 'select', label: 'Style', default: 'a', options: [] })],
      ['arrows', F({ type: 'toggle', label: 'Arrows', default: true })],
      ['arrowSize', F({ type: 'number', label: 'Arrow size', default: 28, when: ARROWS })],
    ];
    const g = groupFields(entries);
    expect(compactGroups(g)).toEqual(g);
  });
  it('never moves a lone setting under another section heading', () => {
    const entries: Entry[] = [
      ['posX', F({ type: 'number', label: 'Position X', default: 50, suffix: '%' })],
      ['posY', F({ type: 'number', label: 'Position Y', default: 50, suffix: '%' })],
      ['effect', F({ type: 'select', label: 'Transition', default: 'fade', options: [] })],
    ];
    const out = compactGroups(groupFields(entries)).map((g) => [g.id, g.clusters.map((c) => c.fields.map(([k]) => k))]);
    expect(out).toEqual([['position', [['posX', 'posY']]], ['timing', [['effect']]]]);
  });
});
