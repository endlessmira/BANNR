import type { BannerElement, ID, Page, PageTransition, Project, Size } from './types';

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

const TRANSITIONS: readonly PageTransition[] = ['none', 'fade', 'slide-left', 'slide-right', 'slide-up', 'slide-down', 'flip'];
export const PAGE_TRANSITION_OPTIONS: ReadonlyArray<readonly [PageTransition, string]> = [
  ['none', 'None'], ['fade', 'Fade'], ['slide-left', 'Slide left'], ['slide-right', 'Slide right'],
  ['slide-up', 'Slide up'], ['slide-down', 'Slide down'], ['flip', 'Flip'],
];

/** How pages change: transition (default Fade) and its duration in seconds (default 0.5). */
export function pageSettingsOf(s: Size): { transition: PageTransition; duration: number } {
  const ps = s.pageSettings ?? {};
  const t = ps.transition !== undefined && TRANSITIONS.includes(ps.transition) ? ps.transition : 'fade';
  const d = Number(ps.duration);
  return { transition: t, duration: Number.isFinite(d) && ps.duration !== undefined ? Math.min(2, Math.max(0.1, d)) : 0.5 };
}

/** The page shown from the animation limit on, and in the backup image: the chosen one, else the last page. */
export function finalPageId(s: Size): ID | null {
  const pages = s.pages;
  if (!pages || pages.length === 0) return null;
  const f = s.pageSettings?.finalPage;
  return f !== undefined && pages.some((p) => p.id === f) ? f : pages[pages.length - 1]!.id;
}

/** A page's timer: off by default, 5 s, to the next page (the first page after the last). */
export function pageTimer(s: Size, i: number): { on: boolean; after: number; next: ID; nextIndex: number } {
  const pages = pagesOf(s);
  const pg = pages[i];
  const fallback = pages.length > 1 ? (i + 1) % pages.length : 0;
  const ni = pg?.next !== undefined ? pages.findIndex((p) => p.id === pg.next) : -1;
  const nextIndex = ni >= 0 && ni !== i ? ni : fallback;
  const a = Number(pg?.after);
  return {
    on: pg?.timerOn === true,
    after: pg?.after !== undefined && Number.isFinite(a) && a > 0 ? Math.min(30, a) : 5,
    next: pages[nextIndex]!.id,
    nextIndex,
  };
}

/** The project for the editor preview: every page, starting on the page being edited. */
export function projectPreviewFrom(p: Project, sizeId: ID, pageId: ID | null): Project {
  const s = p.sizes.find((x) => x.id === sizeId);
  if (!s || !s.pages || s.pages.length < 2 || pageId === null) return p;
  return { ...p, sizes: p.sizes.map((x) => (x.id === sizeId ? { ...x, previewPage: pageId } : x)) };
}
