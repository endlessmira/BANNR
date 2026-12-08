import { nanoid } from 'nanoid';
import { cloneElement } from '@/model/factories';
import { currentPage, pageElements } from '@/model/pages';
import type { BannerElement, ID, Page, Size } from '@/model/types';
import type { MenuItem } from '@/ui/menu';
import { stackOrder } from './layers';
import { mutateSize } from './mutate';
import { findSize } from './ops';
import { useEditorStore } from './store/editorStore';

/** PAGES (editor): add, duplicate, rename, move and delete pages, and copy layers to another page. All undoable. */
const newPageId = (): ID => `pg_${nanoid(10)}` as ID;

/** Before the first page change: the size gets its page list, and every layer so far goes on Page 1. */
export function ensurePages(s: Size): Page[] {
  const pages = s.pages && s.pages.length > 0 ? s.pages : (s.pages = [{ id: newPageId(), name: 'Page 1' }]);
  const first = pages[0]!.id;
  for (const e of s.elements) if (e.pageId === undefined) e.pageId = first;
  return pages;
}

const pageAt = (pages: readonly Page[], id: ID | null): ID => (id && pages.some((p) => p.id === id) ? id : pages[0]!.id);

function nextName(pages: readonly Page[]): string {
  let n = pages.length + 1;
  while (pages.some((p) => p.name === `Page ${n}`)) n++;
  return `Page ${n}`;
}

function active(): { sizeId: ID; size: Size } | null {
  const st = useEditorStore.getState();
  const size = st.project ? findSize(st.project, st.activeSizeId) : undefined;
  return size ? { sizeId: size.id, size } : null;
}

/** A new page after the current one (or after fromId): empty, or a copy of that page's layers. Opens it. */
export function addPage(mode: 'empty' | 'duplicate', fromId?: ID): ID | null {
  const a = active();
  if (!a) return null;
  const st = useEditorStore.getState();
  const from = fromId !== undefined && fromId !== '' ? fromId : currentPage(a.size, st.activePageId);
  const copies = mode === 'duplicate' ? pageElements(a.size, from).map((e) => cloneElement(e)) : [];
  const id = newPageId();
  st.update((d) => mutateSize(d, a.sizeId, (s) => {
    const pages = ensurePages(s);
    const src = pageAt(pages, from);
    pages.splice(pages.findIndex((p) => p.id === src) + 1, 0, { id, name: nextName(pages) });
    for (const c of copies) { c.pageId = id; s.elements.push(c); }
  }));
  useEditorStore.getState().setActivePage(id);
  return id;
}

export function renamePage(id: ID, name: string): void {
  const a = active();
  const v = name.trim().slice(0, 40);
  if (!a || !v) return;
  useEditorStore.getState().update((d) => mutateSize(d, a.sizeId, (s) => {
    const pages = ensurePages(s);
    const pg = pages.find((p) => p.id === pageAt(pages, id || null));
    if (pg && pg.name !== v) pg.name = v;
  }));
}

/** Deletes a page and its layers (never the last page). */
export function deletePage(id: ID): void {
  const a = active();
  const pages = a?.size.pages;
  if (!a || !pages || pages.length < 2) return;
  const st = useEditorStore.getState();
  const target = pageAt(pages, id || null);
  const i = pages.findIndex((p) => p.id === target);
  const wasCurrent = currentPage(a.size, st.activePageId) === target;
  const next = pages[i > 0 ? i - 1 : 1]!.id;
  st.update((d) => mutateSize(d, a.sizeId, (s) => {
    const first = ensurePages(s)[0]!.id;
    s.elements = s.elements.filter((e) => (e.pageId ?? first) !== target);
    s.pages = (s.pages ?? []).filter((p) => p.id !== target);
  }));
  if (wasCurrent) useEditorStore.getState().setActivePage(next);
}

export function movePage(id: ID, dir: -1 | 1): void {
  const a = active();
  if (!a) return;
  useEditorStore.getState().update((d) => mutateSize(d, a.sizeId, (s) => {
    const pages = ensurePages(s);
    const i = pages.findIndex((p) => p.id === pageAt(pages, id || null));
    const j = i + dir;
    if (i < 0 || j < 0 || j >= pages.length) return;
    const [pg] = pages.splice(i, 1);
    if (pg) pages.splice(j, 0, pg);
  }));
}

/** Copies the selected layers of the current page to the top of another page. You stay on the current page. */
export function copyToPage(target: ID): void {
  const a = active();
  const pages = a?.size.pages;
  if (!a || !pages || pages.length < 2 || !pages.some((p) => p.id === target)) return;
  const st = useEditorStore.getState();
  const cur = currentPage(a.size, st.activePageId);
  if (target === cur) return;
  const sel = new Set(st.selection);
  const picked = stackOrder(pageElements(a.size, cur)).filter((e) => sel.has(e.id));
  if (picked.length === 0) return;
  const top = pageElements(a.size, target).reduce((m, e) => Math.max(m, e.zIndex), 0);
  const copies: BannerElement[] = picked.map((e, i) => {
    const c = cloneElement(e);
    c.pageId = target;
    c.zIndex = top + 1 + i;
    return c;
  });
  st.update((d) => mutateSize(d, a.sizeId, (s) => { s.elements.push(...copies); }));
}

/** "Copy to Page 2"… items for the layer menu (none with a single page). */
export function pageCopyItems(): MenuItem[] {
  const a = active();
  const pages = a?.size.pages;
  if (!a || !pages || pages.length < 2) return [];
  const cur = currentPage(a.size, useEditorStore.getState().activePageId);
  return ['sep', ...pages.filter((p) => p.id !== cur).map((p): MenuItem => ({ label: `Copy to ${p.name}`, onSelect: () => copyToPage(p.id) }))];
}
