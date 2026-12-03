import { describe, expect, it } from 'vitest';
import type { SettingField } from '../../components/types';
import { groupFields, rowOf } from './fieldGroups';

const F = (o: Record<string, unknown>): SettingField => o as unknown as SettingField;
const DRAG = { key: 'gesture', is: ['drag'] };

const GESTURE: Array<[string, SettingField]> = [
  ['gesture', F({ type: 'select', label: 'Gesture', default: 'tap', options: [] })],
  ['look', F({ type: 'select', label: 'Cursor', default: 'hand', options: [] })],
  ['fill', F({ type: 'color', label: 'Fill colour', default: '#ffffff' })],
  ['stroke', F({ type: 'color', label: 'Stroke colour', default: '#111111' })],
  ['strokeWidth', F({ type: 'number', label: 'Stroke width', default: 1.5 })],
  ['size', F({ type: 'number', label: 'Cursor size', default: 48, suffix: 'px' })],
  ['shadow', F({ type: 'toggle', label: 'Shadow', default: true })],
  ['posX', F({ type: 'number', label: 'Position X', default: 50, suffix: '%' })],
  ['posY', F({ type: 'number', label: 'Position Y', default: 55, suffix: '%' })],
  ['travel', F({ type: 'number', label: 'Movement size', default: 40, suffix: '%' })],
  ['endX', F({ type: 'number', label: 'Drag to X', default: 75, suffix: '%', when: DRAG })],
  ['duration', F({ type: 'number', label: 'One movement', default: 1.2, suffix: 's' })],
  ['repeat', F({ type: 'number', label: 'Repeats', default: 2 })],
  ['pause', F({ type: 'number', label: 'Pause', default: 1.5, suffix: 's' })],
  ['easing', F({ type: 'select', label: 'Easing', default: 'ease', options: [] })],
  ['delay', F({ type: 'number', label: 'Appear after', default: 1, suffix: 's' })],
  ['autoStop', F({ type: 'number', label: 'Stop after', default: 15, suffix: 's' })],
  ['ripple', F({ type: 'toggle', label: 'Ripple on press', default: false })],
  ['rippleColor', F({ type: 'color', label: 'Ripple colour', default: '#fff', when: { key: 'ripple', is: ['true'] } })],
  ['showLabel', F({ type: 'toggle', label: 'Label', default: false })],
  ['labelText', F({ type: 'text', label: 'Label text', default: 'Swipe', when: { key: 'showLabel', is: ['true'] } })],
  ['labelColor', F({ type: 'color', label: 'Label text colour', default: '#fff' })],
  ['labelBg', F({ type: 'color', label: 'Label background', default: '#000' })],
  ['hideOn', F({ type: 'select', label: 'Hide when', default: 'hover', options: [] })],
  ['inBackup', F({ type: 'toggle', label: 'Show in the backup image', default: false })],
];

describe('groupFields', () => {
  it('puts the Gesture settings into groups, with fill, stroke and shadow on their own rows', () => {
    const shape = groupFields(GESTURE).map((g) => [g.id, g.rows.map((r) => [r.id, r.fields.map(([k]) => k)])]);
    expect(shape).toEqual([
      ['general', [['general', ['gesture', 'look', 'size']]]],
      ['appearance', [['fill', ['fill']], ['stroke', ['stroke', 'strokeWidth']], ['shadow', ['shadow']]]],
      ['position', [['position', ['posX', 'posY', 'travel', 'endX']]]],
      ['timing', [['timing', ['duration', 'repeat', 'pause', 'easing', 'delay', 'autoStop']]]],
      ['behaviour', [['ripple', ['ripple', 'rippleColor']], ['behaviour', ['hideOn', 'inBackup']]]],
      ['label', [['label', ['showLabel', 'labelText', 'labelColor', 'labelBg']]]],
    ]);
  });

  it('gives groups readable titles, and none for general settings', () => {
    const titles = groupFields(GESTURE).map((g) => g.title);
    expect(titles).toEqual(['', 'Appearance', 'Position', 'Timing', 'Behaviour', 'Label']);
  });

  it('keeps a setting with its switch when its own name says nothing', () => {
    const peel: Array<[string, SettingField]> = [
      ['autoPeek', F({ type: 'toggle', label: 'Auto peek', default: true })],
      ['peekAmount', F({ type: 'number', label: 'Peek size', default: 25, suffix: '%', when: { key: 'autoPeek', is: ['true'] } })],
    ];
    expect(groupFields(peel).map((g) => g.rows.map((r) => r.fields.map(([k]) => k)))).toEqual([[['autoPeek', 'peekAmount']]]);
  });

  it('sorts single settings by name and unit', () => {
    expect(rowOf('borderColor', F({ type: 'color', label: 'Border colour', default: '#000' }))).toBe('stroke');
    expect(rowOf('bg', F({ type: 'color', label: 'Background', default: '#fff' }))).toBe('fill');
    expect(rowOf('interval', F({ type: 'number', label: 'Every', default: 3, suffix: 's' }))).toBe('timing');
    expect(rowOf('slides', F({ type: 'group', label: 'Slides', default: [] }))).toBe('items');
    expect(rowOf('brush', F({ type: 'number', label: 'Brush size', default: 40 }))).toBe('general');
  });
});
