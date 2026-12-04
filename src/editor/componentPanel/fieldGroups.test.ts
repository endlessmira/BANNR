import { describe, expect, it } from 'vitest';
import type { SettingField } from '../../components/types';
import { groupFields, rowOf, spanOf } from './fieldGroups';

type Entry = [string, SettingField];
const F = (o: Record<string, unknown>): SettingField => o as unknown as SettingField;
const shape = (entries: Entry[]) =>
  groupFields(entries).map((g) => [g.id, g.clusters.map((c) => [c.kind, c.name, c.fields.map(([k]) => k)])]);

const DRAG = { key: 'gesture', is: ['drag'] };
const RIPPLE = { key: 'ripple', is: ['true'] };
const LABEL = { key: 'showLabel', is: ['true'] };
const GESTURE: Entry[] = [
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
  ['rippleColor', F({ type: 'color', label: 'Ripple colour', default: '#fff', when: RIPPLE })],
  ['showLabel', F({ type: 'toggle', label: 'Label', default: false })],
  ['labelText', F({ type: 'text', label: 'Label text', default: 'Swipe', when: LABEL })],
  ['labelColor', F({ type: 'color', label: 'Label text colour', default: '#fff', when: LABEL })],
  ['labelBg', F({ type: 'color', label: 'Label background', default: '#000', when: LABEL })],
  ['hideOn', F({ type: 'select', label: 'Hide when', default: 'hover', options: [] })],
  ['inBackup', F({ type: 'toggle', label: 'Show in the backup image', default: false })],
];

describe('groupFields', () => {
  it('sorts the Gesture settings into sections, rows and switch cards', () => {
    expect(shape(GESTURE)).toEqual([
      ['general', [['row', 'general', ['gesture', 'look', 'size']]]],
      ['appearance', [['row', 'fill', ['fill']], ['row', 'stroke', ['stroke', 'strokeWidth']], ['row', 'shadow', ['shadow']]]],
      ['position', [['row', 'position', ['posX', 'posY', 'travel', 'endX']]]],
      ['timing', [['row', 'timing', ['duration', 'repeat', 'pause', 'easing', 'delay', 'autoStop']]]],
      ['label', [['switch', 'showLabel', ['showLabel', 'labelText', 'labelColor', 'labelBg']]]],
      ['interaction', [['switch', 'ripple', ['ripple', 'rippleColor']], ['row', 'interaction', ['hideOn', 'inBackup']]]],
    ]);
  });

  it('titles sections and leaves general settings untitled', () => {
    expect(groupFields(GESTURE).map((g) => g.title)).toEqual(['', 'Appearance', 'Position', 'Timing', 'Label', 'Interaction']);
  });

  it('puts carousel arrows and dots into switch cards under Navigation', () => {
    const ARROWS = { key: 'arrows', is: ['true'] };
    const DOTS = { key: 'dots', is: ['true'] };
    const XY = { key: 'dotPosition', is: ['xy'] };
    const CAROUSEL: Entry[] = [
      ['style', F({ type: 'select', label: 'Style', default: 'classic', options: [] })],
      ['bgColor', F({ type: 'color', label: 'Background colour', default: 'transparent' })],
      ['arrows', F({ type: 'toggle', label: 'Arrows', default: true })],
      ['arrowSize', F({ type: 'number', label: 'Arrow size', default: 28, suffix: 'px', when: ARROWS })],
      ['arrowX', F({ type: 'number', label: 'Arrow X', default: 50, suffix: '%', when: ARROWS })],
      ['navColor', F({ type: 'color', label: 'Arrow colour', default: '#111', when: ARROWS })],
      ['dots', F({ type: 'toggle', label: 'Dots', default: true })],
      ['dotPosition', F({ type: 'select', label: 'Dot position', default: 'bottom', options: [], when: DOTS })],
      ['dotX', F({ type: 'number', label: 'Dot X', default: 50, suffix: '%', when: XY })],
      ['dotColor', F({ type: 'color', label: 'Dot colour', default: '#111', when: DOTS })],
      ['hint', F({ type: 'toggle', label: 'Interaction hint', default: false })],
      ['tapExit', F({ type: 'toggle', label: 'Tap opens landing page', default: true })],
    ];
    expect(shape(CAROUSEL)).toEqual([
      ['general', [['row', 'general', ['style']]]],
      ['appearance', [['row', 'fill', ['bgColor']]]],
      ['navigation', [
        ['switch', 'arrows', ['arrows', 'arrowSize', 'arrowX', 'navColor']],
        ['switch', 'dots', ['dots', 'dotPosition', 'dotX', 'dotColor']],
      ]],
      ['interaction', [['row', 'interaction', ['hint', 'tapExit']]]],
    ]);
  });

  it('makes a switch card for an on/off setting with settings that depend on it', () => {
    const peel: Entry[] = [
      ['autoPeek', F({ type: 'toggle', label: 'Auto peek', default: true })],
      ['peekAmount', F({ type: 'number', label: 'Peek size', default: 25, suffix: '%', when: { key: 'autoPeek', is: ['true'] } })],
    ];
    expect(shape(peel)).toEqual([['interaction', [['switch', 'autoPeek', ['autoPeek', 'peekAmount']]]]]);
  });
});

describe('switch cards while off', () => {
  it('keeps the card for an on/off setting when its settings are hidden', () => {
    const ARROWS = { key: 'arrows', is: ['true'] };
    const all: Entry[] = [
      ['arrows', F({ type: 'toggle', label: 'Arrows', default: true })],
      ['arrowSize', F({ type: 'number', label: 'Arrow size', default: 28, suffix: 'px', when: ARROWS })],
    ];
    const visible = all.slice(0, 1);
    expect(shape(visible)).toEqual([['navigation', [['row', 'nav', ['arrows']]]]]);
    const off = groupFields(visible, all).map((g) => [g.id, g.clusters.map((c) => [c.kind, c.name, c.fields.map(([k]) => k)])]);
    expect(off).toEqual([['navigation', [['switch', 'arrows', ['arrows']]]]]);
  });
});

describe('rowOf', () => {
  it('sorts single settings by name and unit', () => {
    expect(rowOf('borderColor', F({ type: 'color', label: 'Border colour', default: '#000' }))).toBe('stroke');
    expect(rowOf('bg', F({ type: 'color', label: 'Background', default: '#fff' }))).toBe('fill');
    expect(rowOf('interval', F({ type: 'number', label: 'Every', default: 3, suffix: 's' }))).toBe('timing');
    expect(rowOf('autoAdvance', F({ type: 'toggle', label: 'Auto-advance', default: true }))).toBe('timing');
    expect(rowOf('itemScale', F({ type: 'slider', label: 'Product size', default: 80, suffix: '%' }))).toBe('media');
    expect(rowOf('slides', F({ type: 'group', label: 'Slides', default: [] }))).toBe('items');
    expect(rowOf('brush', F({ type: 'number', label: 'Brush size', default: 40 }))).toBe('general');
  });
});

describe('spanOf', () => {
  it('gives tall or wide settings the whole row', () => {
    expect(spanOf(F({ type: 'color', label: 'Fill', default: '#fff' }))).toBe('full');
    expect(spanOf(F({ type: 'toggle', label: 'Dots', default: true }))).toBe('full');
    expect(spanOf(F({ type: 'text', label: 'Body', default: '', multiline: true }))).toBe('full');
    expect(spanOf(F({ type: 'number', label: 'Y', default: 0, help: 'x'.repeat(71) }))).toBe('full');
    expect(spanOf(F({ type: 'number', label: 'Size', default: 7, suffix: 'px' }))).toBe('half');
    expect(spanOf(F({ type: 'select', label: 'Style', default: 'dot', options: [] }))).toBe('half');
  });
});
