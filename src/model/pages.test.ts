import { describe, expect, it } from 'vitest';
import { createProject, createShape, createSize, createText } from './factories';
import { claimLayers, currentPage, onPage, pageElements, pageView, pagesOf, projectPageView } from './pages';
import type { Size } from './types';

/** Page 1: a, b. Page 2: c. */
const paged = (): Size => {
  const s = createSize(480, 480, {
    elements: [createText({ id: 'a', pageId: 'p1' }), createShape({ id: 'b', pageId: 'p1' }), createText({ id: 'c', pageId: 'p2' })],
  });
  s.pages = [{ id: 'p1', name: 'Page 1' }, { id: 'p2', name: 'Page 2' }];
  return s;
};

describe('pages (model)', () => {
  it('a size without pages is one page; layers without a page are on the first page', () => {
    const one = createSize(300, 250, { elements: [createText({ id: 'a' })] });
    expect(pagesOf(one)).toEqual([{ id: '', name: 'Page 1' }]);
    expect(currentPage(one, 'x')).toBeNull();
    expect(pageElements(one, null).map((e) => e.id)).toEqual(['a']);
    expect(pageView(one, null)).toBe(one);
    const s = paged();
    expect(currentPage(s, 'p2')).toBe('p2');
    expect(currentPage(s, 'gone')).toBe('p1');
    delete s.elements[0]!.pageId;
    expect(pageElements(s, 'p1').map((e) => e.id)).toEqual(['a', 'b']);
    expect(pageElements(s, 'p2').map((e) => e.id)).toEqual(['c']);
    const v = pageView(s, 'p2');
    expect(v.elements.map((e) => e.id)).toEqual(['c']);
    expect('pages' in v).toBe(false);
    const p = createProject('P', { platform: 'cm360', sizes: [s] });
    expect(projectPageView(p, s.id, 'p2').sizes[0]!.elements).toHaveLength(1);
    expect(p.sizes[0]!.elements).toHaveLength(3);
  });

  it('new layers go on the page being edited; old layers without a page stay on the first page', () => {
    const before = createProject('P', { platform: 'cm360', sizes: [paged()] });
    const after = structuredClone(before);
    const s = after.sizes[0]!;
    delete s.elements[0]!.pageId;
    s.elements.push(createText({ id: 'd' }));
    claimLayers(after, before, s.id, 'p2');
    expect(s.elements.map((e) => e.pageId)).toEqual(['p1', 'p1', 'p2', 'p2']);
    const plain = createProject('Q', { platform: 'cm360', sizes: [createSize(300, 250, { elements: [createText({ id: 'x' })] })] });
    claimLayers(plain, plain, plain.sizes[0]!.id, null);
    expect(plain.sizes[0]!.elements[0]!.pageId).toBeUndefined();
  });

  it('onPage edits one page only and leaves the other pages alone', () => {
    const s = paged();
    const ref = s.elements;
    onPage(s, 'p1', (v) => { v.elements[0]!.name = 'renamed'; });
    expect(s.elements).toBe(ref);
    expect(s.elements[0]!.name).toBe('renamed');
    onPage(s, 'p1', (v) => { v.elements = [v.elements[1]!, v.elements[0]!]; });
    expect(s.elements.map((e) => e.id)).toEqual(['c', 'b', 'a']);
    const one = createSize(300, 250, { elements: [createText({ id: 'z' })] });
    let seen = 0;
    onPage(one, null, (v) => { seen = v === one ? v.elements.length : -1; });
    expect(seen).toBe(1);
  });
});
