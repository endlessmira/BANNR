import type { BannerElement, ID, Page, Project, Size } from './types';

/**
 * PAGES: a size can have several pages, each with its own layers. Every top-level layer has a pageId;
 * a layer without one (and every layer of a size without a page list) is on the first page.
 * The editor works on one page at a time through pageView; the renderer shows the first page (pages part 1).
 */

/** The pages of a size. A size without a page list has one page, "Page 1" (id ''). */
export const pagesOf = (s: Size): Page[] => (s.pages && s.pages.length > 0 ? s.pages : [{ id: '' as ID, name: 'Page 1' }]);

/** The page being edited: the wanted one if it exists, else the first page (null = no page list). */
export function currentPage(s: Size | undefined, wanted: ID | null): ID | null {
  const pages = s?.pages;
  if (!pages || pages.length === 0) return null;
  return wanted !== null && pages.some((p) => p.id === wanted) ? wanted : pages[0]!.id;
}

/** The top-level layers on a page. */
export function pageElements(s: Size, pageId: ID | null): BannerElement[] {
  const pages = s.pages;
  if (!pages || pages.length === 0) return s.elements;
  const first = pages[0]!.id;
  const want = pageId !== null && pages.some((p) => p.id === pageId) ? pageId : first;
  return s.elements.filter((e) => (e.pageId ?? first) === want);
}

/** The size as a single page: only that page's layers, no page list. */
export function pageView(s: Size, pageId: ID | null): Size {
  if (!s.pages || s.pages.length === 0) return s;
  const v: Size = { ...s, elements: pageElements(s, pageId) };
  delete v.pages;
  return v;
}

/** The project with one size reduced to one page (canvas and preview). */
export function projectPageView(p: Project, sizeId: ID, pageId: ID | null): Project {
  const s = p.sizes.find((x) => x.id === sizeId);
  if (!s || !s.pages || s.pages.length === 0) return p;
  return { ...p, sizes: p.sizes.map((x) => (x.id === sizeId ? pageView(x, pageId) : x)) };
}

/**
 * After an edit: layers that are new in this size go on the page being edited; layers that already
 * existed without a page stay on the first page. Sizes without a page list are left alone.
 */
export function claimLayers(p: Project, before: Project, sizeId: ID | null, pageId: ID | null): void {
  const s = sizeId ? p.sizes.find((x) => x.id === sizeId) : undefined;
  if (!s || !s.pages || s.pages.length === 0) return;
  const pid = currentPage(s, pageId);
  const first = s.pages[0]!.id;
  const old = before.sizes.find((x) => x.id === sizeId);
  const known = new Set(old ? old.elements.map((e) => e.id) : []);
  for (const e of s.elements) if (e.pageId === undefined) e.pageId = known.has(e.id) ? first : pid ?? first;
}

/** Runs an edit on one page: fn sees only that page's layers; a new order is written back after the other pages. */
export function onPage(s: Size, pageId: ID | null, fn: (view: Size) => void): void {
  if (!s.pages || s.pages.length === 0) { fn(s); return; }
  const mine = pageElements(s, pageId);
  const own = new Set(mine);
  const rest = s.elements.filter((e) => !own.has(e));
  const view: Size = { ...s, elements: mine };
  fn(view);
  if (view.elements !== mine) s.elements = [...rest, ...view.elements];
}
