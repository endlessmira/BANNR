import { beforeEach, describe, expect, it } from 'vitest';
import { adaptSize } from '@/model/adapt';
import { createProject, createShape, createSize, createText } from '@/model/factories';
import { pageElements } from '@/model/pages';
import { renderBanner } from '@/renderer';
import { addElement, selectAll } from './actions';
import { arrange } from './layers';
import { addPage, copyToPage, deletePage, movePage, renamePage } from './pages';
import { useEditorStore } from './store/editorStore';

const st = () => useEditorStore.getState();
const sz = () => st().project!.sizes[0]!;

beforeEach(() => {
  const size = createSize(480, 480, {
    elements: [createText({ id: 'tA', zIndex: 1, text: 'PAGE ONE' }), createShape({ id: 'rB', zIndex: 2 })],
  });
  st().load(createProject('P', { platform: 'cm360', sizes: [size] }));
});

describe('pages (editor)', () => {
  it('a new empty page starts empty; new layers land on it; Select all and ordering stay on it', () => {
    const p2 = addPage('empty')!;
    const first = sz().pages![0]!.id;
    expect(sz().pages!.map((p) => p.name)).toEqual(['Page 1', 'Page 2']);
    expect(st().activePageId).toBe(p2);
    expect(sz().elements.map((e) => e.pageId)).toEqual([first, first]);
    addElement('text');
    const added = sz().elements[2]!;
    expect(added.pageId).toBe(p2);
    selectAll();
    expect(st().selection).toEqual([added.id]);
    arrange('back');
    expect(pageElements(sz(), first).map((e) => [e.id, e.zIndex])).toEqual([['tA', 1], ['rB', 2]]);
    renamePage(p2, '  Offer ');
    expect(sz().pages![1]!.name).toBe('Offer');
  });

  it('duplicate a page, copy a layer to another page, move and delete pages, and undo', () => {
    const dup = addPage('duplicate')!;
    const first = sz().pages![0]!.id;
    const copies = pageElements(sz(), dup);
    expect(copies.map((e) => e.name)).toEqual(pageElements(sz(), first).map((e) => e.name));
    expect(copies.map((e) => e.id)).not.toContain('tA');
    st().setActivePage(first);
    st().select(['tA']);
    copyToPage(dup);
    expect(pageElements(sz(), dup)).toHaveLength(3);
    expect(st().activePageId).toBe(first);
    movePage(dup, -1);
    expect(sz().pages![0]!.id).toBe(dup);
    deletePage(dup);
    expect(sz().pages!.map((p) => p.id)).toEqual([first]);
    expect(sz().elements.map((e) => e.id)).toEqual(['tA', 'rB']);
    st().undo();
    expect(sz().pages).toHaveLength(2);
    expect(sz().elements).toHaveLength(5);
  });

  it('the banner holds every page, one shown at a time; sizes generated from the master copy the pages', () => {
    addPage('empty');
    addElement('text');
    const p = st().project!;
    const html = renderBanner(p, p.sizes[0]!.id, { resolveAsset: (x) => x }).html;
    expect(html).toContain('PAGE ONE');
    expect(html).toContain('Your headline');
    expect(html.split('class="bannr-page"').length - 1).toBe(2);
    const g = adaptSize(p.sizes[0]!, 300, 250);
    expect(g.pages).toEqual(p.sizes[0]!.pages);
    expect(g.elements.map((e) => e.pageId)).toEqual(p.sizes[0]!.elements.map((e) => e.pageId));
  });
});
