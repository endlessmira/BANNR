import { describe, expect, it } from 'vitest';
import { ELEMENT_DRAG_TYPE, dragKind } from './dropKind';

describe('drag kinds', () => {
  it('tells files, component cards and toolbar layers apart', () => {
    expect(dragKind(['Files'])).toBe('files');
    expect(dragKind(['application/x-bannr-component', 'text/plain'])).toBe('component');
    expect(dragKind([ELEMENT_DRAG_TYPE])).toBe('element');
    expect(dragKind(['text/plain'])).toBeNull();
    expect(dragKind(undefined)).toBeNull();
  });
});
