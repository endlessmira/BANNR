import { describe, expect, it } from 'vitest';
import type { SettingField } from '../../components/types';
import { pairUp } from './fieldGroups';

type Entry = [string, SettingField];
const F = (o: Record<string, unknown>): SettingField => o as unknown as SettingField;
const n = (k: string, label: string): Entry => [k, F({ type: 'number', label, default: 0 })];
const shape = (es: Entry[]) => pairUp(es).map((it) => (it.kind === 'one' ? it.entry[0] : [it.a[0], it.b[0]]));

describe('pairUp', () => {
  it('pairs X with Y, Width with Height', () => {
    expect(shape([n('place', 'Position'), n('x', 'X'), n('y', 'Y'), n('w', 'Width'), n('h', 'Height')]))
      .toEqual(['place', ['x', 'y'], ['w', 'h']]);
  });
  it('moves a Y up next to its X, and only pairs matching names', () => {
    expect(shape([n('posX', 'Position X'), n('travel', 'Movement size'), n('endX', 'Drag to X'), n('posY', 'Position Y'), n('endY', 'Drag to Y')]))
      .toEqual([['posX', 'posY'], 'travel', ['endX', 'endY']]);
  });
  it('leaves lone settings and wide fields alone', () => {
    const color: Entry = ['c', F({ type: 'color', label: 'Dot Y', default: '#fff' })];
    expect(shape([n('dotX', 'Dot X'), color, n('size', 'Size')])).toEqual(['dotX', 'c', 'size']);
  });
});
