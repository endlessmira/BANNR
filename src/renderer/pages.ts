import { finalPageId, pageElements, pageSettingsOf, pageTimer } from '@/model/pages';
import type { BannerElement, Project, Size } from '@/model/types';
import { BANNER_ROOT_ID } from './constants';
import { escapeHtml } from './escape';

/**
 * PAGES in the banner (2+ pages): every page is rendered in its own .bannr-page; only the one with data-on
 * shows (display:none restarts the CSS animations of a page each time it appears). The page script switches
 * pages after each page's timer, on bannr.page(n), and to the final page at the animation limit.
 * Time comes from .bannr-clock, a hidden CSS animation as long as the limit, so the preview's pause and
 * scrubbing (which control CSS animations) also control the page timers.
 */
const limitOf = (p: Project): number => {
  const n = Number(p.settings.maxAnimationSeconds);
  return Number.isFinite(n) && n > 0 ? n : 30;
};
const r3 = (n: number): number => Math.round(n * 1000) / 1000;

/** The pages' markup: page 1 shown (or the page the editor preview starts on), plus the clock. */
export function pagesHtml(size: Size, render: (els: BannerElement[]) => string): string {
  const pages = size.pages ?? [];
  const start = Math.max(0, pages.findIndex((p) => p.id === size.previewPage));
  return pages
    .map((pg, i) => `<div class="bannr-page" data-page="${escapeHtml(pg.id)}"${i === start ? ' data-on=""' : ''}>${render(pageElements(size, pg.id))}</div>`)
    .join('') + '<div class="bannr-clock" aria-hidden="true"></div>';
}

const SLIDES: Readonly<Record<string, readonly [string, string]>> = {
  'slide-left': ['translateX(100%)', 'translateX(-100%)'],
  'slide-right': ['translateX(-100%)', 'translateX(100%)'],
  'slide-up': ['translateY(100%)', 'translateY(-100%)'],
  'slide-down': ['translateY(-100%)', 'translateY(100%)'],
};

export function pagesCss(size: Size, project: Project): string {
  const { transition: t, duration } = pageSettingsOf(size);
  const d = r3(duration);
  const out = [
    '.bannr-page{position:absolute;inset:0;display:none;pointer-events:none}.bannr-page[data-on]{display:block}',
    `.bannr-clock{position:absolute;left:0;top:0;width:0;height:0;overflow:hidden;animation:bnp-clock ${limitOf(project)}s linear 0s 1 both}`,
    '@keyframes bnp-clock{from{visibility:hidden}to{visibility:hidden}}',
  ];
  if (t === 'fade') {
    out.push(`.bnp-in{animation:bnp-fi ${d}s ease both}.bnp-out{animation:bnp-fo ${d}s ease both}` +
      '@keyframes bnp-fi{from{opacity:0}to{opacity:1}}@keyframes bnp-fo{from{opacity:1}to{opacity:0}}');
  }
  const sl = SLIDES[t];
  if (sl) {
    out.push(`.bnp-in{animation:bnp-si ${d}s cubic-bezier(.4,0,.2,1) both}.bnp-out{animation:bnp-so ${d}s cubic-bezier(.4,0,.2,1) both}` +
      `@keyframes bnp-si{from{transform:${sl[0]}}to{transform:none}}@keyframes bnp-so{from{transform:none}to{transform:${sl[1]}}}`);
  }
  if (t === 'flip') {
    const h = r3(d / 2);
    out.push(`#${BANNER_ROOT_ID}{perspective:${Math.round(Math.max(size.width, size.height) * 3)}px}` +
      '.bannr-page{backface-visibility:hidden;-webkit-backface-visibility:hidden}' +
      `.bnp-out{animation:bnp-flo ${h}s ease-in both}.bnp-in{animation:bnp-fli ${h}s ease-out ${h}s both}` +
      '@keyframes bnp-flo{from{transform:none}to{transform:rotateY(90deg)}}@keyframes bnp-fli{from{transform:rotateY(-90deg)}to{transform:none}}');
  }
  out.push('@media (prefers-reduced-motion:reduce){.bnp-in,.bnp-out{animation:none!important}}');
  return out.join('\n');
}

// Vanilla JS. Never opens URLs (bannr.exit only), no network.
const PAGES_FN = String.raw`function (cfg) {
  var root = document.getElementById('banner');
  var pages = root ? root.querySelectorAll('.bannr-page') : [];
  if (pages.length < 2) return;
  var bannr = window.bannr;
  var clock = root.querySelector('.bannr-clock'), t0 = Date.now(), cur = 0, since = 0, done = false, tm = null;
  for (var i = 0; i < pages.length; i++) if (pages[i].hasAttribute('data-on')) cur = i;
  var still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function now() {
    var a = clock && clock.getAnimations ? clock.getAnimations()[0] : null;
    return a && a.currentTime != null ? Number(a.currentTime) : Date.now() - t0;
  }
  function show(n) {
    if (n === cur || !(n >= 0 && n < pages.length)) return;
    if (tm) {
      clearTimeout(tm); tm = null;
      for (var k = 0; k < pages.length; k++) {
        pages[k].classList.remove('bnp-in'); pages[k].classList.remove('bnp-out');
        if (k !== cur) pages[k].removeAttribute('data-on');
      }
    }
    var a = pages[cur], b = pages[n], d = cfg.t !== 'none' && !still ? cfg.d : 0;
    b.setAttribute('data-on', '');
    if (bannr.pageShown) bannr.pageShown(b);
    if (d > 0) {
      a.classList.add('bnp-out'); b.classList.add('bnp-in');
      tm = setTimeout(function () {
        tm = null; a.classList.remove('bnp-out'); b.classList.remove('bnp-in');
        if (pages[cur] !== a) a.removeAttribute('data-on');
      }, d);
    } else a.removeAttribute('data-on');
    cur = n; since = now();
    bannr.track('page_' + (n + 1));
  }
  function find(p) {
    if (p === '' || p === 'next') return (cur + 1) % pages.length;
    if (typeof p === 'number') return p - 1;
    for (var i = 0; i < cfg.ids.length; i++) if (cfg.ids[i] === p) return i;
    return -1;
  }
  // Switch to a page by number (1 = the first) or id. Nothing happens after the animation limit.
  bannr.page = function (p) { if (!done) show(find(p)); };
  // On finish (components): after the wait, to the chosen page; an unknown page means the next one.
  bannr.finish = function (p) {
    if (!p || p.onFinish !== 'page' || done) return;
    var n = find(p.finishPage == null ? '' : p.finishPage);
    if (n < 0) n = (cur + 1) % pages.length;
    setTimeout(function () { if (!done) show(n); }, Math.max(0, Number(p.finishDelay) || 0) * 1000);
  };
  function tick() {
    if (done) return;
    var t = now();
    if (t >= cfg.lim) { done = true; show(cfg.fin); return; }
    var w = cfg.w[cur];
    if (w > 0 && t - since >= w) show(cfg.nx[cur]);
    window.requestAnimationFrame(tick);
  }
  window.requestAnimationFrame(tick);
}`;

/**
 * Components on a hidden page start when the page appears (their timers and sizes then match what is seen).
 * Runs after the shared runtime, before the components define themselves. Only with 2+ pages.
 */
export const PAGE_MOUNT_JS = String.raw`(function () {
  var b = window.bannr, def = b && b.define, waiting = [];
  if (!def) return;
  b.define = function (type, factory) {
    def(type, function (el, p) {
      var pg = el && el.closest ? el.closest('.bannr-page') : null;
      if (!pg || pg.hasAttribute('data-on')) return factory(el, p);
      var inst = null, dead = false;
      waiting.push({ pg: pg, go: function () { if (!dead && !inst) inst = factory(el, p); } });
      return { destroy: function () { dead = true; if (inst && inst.destroy) inst.destroy(); } };
    });
  };
  b.pageShown = function (pg) { for (var i = 0; i < waiting.length; i++) if (waiting[i].pg === pg) waiting[i].go(); };
})();`;

/** The page script, with this size's pages, timers, transition and final page. */
export function pagesJs(size: Size, project: Project): string {
  const pages = size.pages ?? [];
  const fin = Math.max(0, pages.findIndex((p) => p.id === finalPageId(size)));
  const ps = pageSettingsOf(size);
  const timers = pages.map((_, i) => pageTimer(size, i));
  const cfg = {
    ids: pages.map((p) => p.id),
    t: ps.transition,
    d: Math.round(ps.duration * 1000),
    fin,
    lim: Math.round(limitOf(project) * 1000),
    w: timers.map((t) => (t.on ? Math.round(t.after * 1000) : 0)),
    nx: timers.map((t) => t.nextIndex),
  };
  return `(${PAGES_FN})(${JSON.stringify(cfg).replace(/</g, '\\u003c')});`;
}
