import { getComponent } from '@/components/registry';
import { resolveProps } from '@/components/settings';
import type { BannerElement, PlatformId, Project, Size } from '@/model/types';
import { jsString } from '@/renderer/escape';
import type { PlatformAdapter } from './adapters/types';

/** An item (slide, side …) with its own click-through URL: a numbered click tag. */
export interface ClickLink { n: number; url: string; el: string; item: number; label: string }

const kidsOf = (e: BannerElement): BannerElement[] => {
  const k = (e as { children?: unknown }).children;
  return Array.isArray(k) ? (k as BannerElement[]) : [];
};

/** A component's own item URLs, in item order ('' = the banner's click-through URL). */
export function itemUrlsOf(e: BannerElement): string[] {
  if (e.type !== 'component') return [];
  const def = getComponent(e.componentType);
  if (!def?.itemUrls) return [];
  return def.itemUrls(resolveProps(def, e.props, e.preset), e.slots).map((u) => (typeof u === 'string' ? u.trim() : ''));
}

/**
 * The numbered click tags of a size. An item's number is its position (slide 1 = clickTag1);
 * if another component already uses that number, it takes the next free one.
 */
export function collectLinks(size: Size): ClickLink[] {
  const out: ClickLink[] = [];
  const used = new Set<number>();
  const walk = (els: readonly BannerElement[]): void => {
    for (const e of els) {
      walk(kidsOf(e));
      if (e.type !== 'component') continue;
      const def = getComponent(e.componentType);
      itemUrlsOf(e).forEach((url, i) => {
        if (!url) return;
        let n = i + 1;
        while (used.has(n)) n++;
        used.add(n);
        out.push({ n, url, el: e.id, item: i, label: `${def?.label ?? 'Component'} · ${def?.linkItem ?? 'Item'} ${i + 1}` });
      });
    }
  };
  walk(size.elements);
  return out.sort((a, b) => a.n - b.n);
}

/** The click tag's name in the banner code. Adform spells it clickTAG. */
export const tagName = (platform: PlatformId, n: number): string => (platform === 'adform' ? `clickTAG${n}` : `clickTag${n}`);

const json = (v: unknown): string => JSON.stringify(v).replace(/</g, '\\u003c');

/** Element id → item → click tag number. The runtime reads it when an item is tapped. */
function linkMap(links: readonly ClickLink[]): string {
  const m: Record<string, Record<string, number>> = {};
  for (const l of links) (m[l.el] ??= {})[String(l.item)] = l.n;
  return `bannr.links = ${json(m)};`;
}

/** n → that click tag's value; the main click tag when it is empty or unknown. */
const tagFn = (links: readonly ClickLink[], ref: (n: number) => string, main: string): string =>
  `function bannrTag(n){ return (${links.map((l) => `n === ${l.n} ? ${ref(l.n)} : `).join('')}'') || ${main}; }`;

const READER = "function bannrReadTag(name, fallback){ var u = ''; new URLSearchParams(window.location.search).forEach(function(v, k){ " +
  "if (!u && k.toLowerCase() === name.toLowerCase()) u = v; }); return u || window[name] || window[name.replace('Tag', 'TAG')] || fallback; }";

function linkHead(platform: PlatformId, links: readonly ClickLink[]): string {
  if (links.length === 0 || platform === 'adform') return '';
  const reads = platform === 'default' || platform === 'ttd';
  const lines = links.map((l) => {
    const name = tagName(platform, l.n);
    return reads ? `var ${name} = bannrReadTag('${name}', ${jsString(l.url)});` : `var ${name} = ${jsString(l.url)};`;
  });
  return ['', '<script type="text/javascript">', ...(reads ? [READER] : []), ...lines, '<\/script>'].join('\n');
}

function linkClickScript(platform: PlatformId, project: Project, links: readonly ClickLink[]): string {
  const map = linkMap(links);
  if (platform === 'adform') {
    return [
      '<script>',
      `var clickTAGvalue = dhtml.getVar('clickTAG', ${jsString(project.landingUrl)});`,
      ...links.map((l) => `var clickTAG${l.n}value = dhtml.getVar('clickTAG${l.n}', ${jsString(l.url)});`),
      "var landingpagetarget = dhtml.getVar('landingPageTarget', '_blank');",
      tagFn(links, (n) => `clickTAG${n}value`, 'clickTAGvalue'),
      map,
      'bannr.exit = function(n){ window.open(bannrTag(n), landingpagetarget); };',
      '<\/script>',
    ].join('\n');
  }
  const fn = tagFn(links, (n) => `window.clickTag${n}`, platform === 'ttd' ? 'clickTag' : 'window.clickTag');
  if (platform === 'flashtalking') {
    return [
      '<script type="text/javascript">',
      'var myFT = window.FT && !(window.bannr && window.bannr.preview) ? new FT() : null;',
      fn,
      map,
      // Flashtalking's click tag 1 is the main URL, so clickTag n is Flashtalking click tag n + 1.
      "bannr.exit = function(n){ return myFT ? myFT.clickTag(n ? n + 1 : 1) : window.open(bannrTag(n), '_blank'); };",
      '<\/script>',
    ].join('\n');
  }
  return ['<script type="text/javascript">', fn, map, "bannr.exit = function(n){ window.open(bannrTag(n), '_blank'); };", '<\/script>'].join('\n');
}

function linkFiles(platform: PlatformId, files: Record<string, string | Blob>, size: Size, links: readonly ClickLink[]): Record<string, string | Blob> {
  if (links.length === 0) return files;
  const adform = files['manifest.json'];
  if (platform === 'adform' && typeof adform === 'string') {
    const m = JSON.parse(adform) as { clicktags?: Record<string, string> };
    m.clicktags = { ...(m.clicktags ?? {}) };
    for (const l of links) m.clicktags[`clickTAG${l.n}`] = l.url;
    return { ...files, 'manifest.json': JSON.stringify(m, null, 2) };
  }
  if (platform === 'flashtalking') {
    const count = Math.max(...links.map((l) => l.n)) + 1;
    return {
      ...files,
      'manifest.js': `FT.manifest(${JSON.stringify({
        filename: 'index.html', width: Math.round(size.width), height: Math.round(size.height), clickTagCount: count,
      }, null, 2)});\n`,
    };
  }
  return files;
}

/** An adapter that also writes the numbered click tags. Without any, its output is unchanged. */
export function withLinks(a: PlatformAdapter): PlatformAdapter {
  return {
    ...a,
    injectHead: (size, project) => a.injectHead(size, project) + linkHead(a.id, collectLinks(size)),
    injectClickScript: (project, size) => {
      const links = size ? collectLinks(size) : [];
      return links.length > 0 ? linkClickScript(a.id, project, links) : a.injectClickScript(project, size);
    },
    extraFiles: (size, project) => linkFiles(a.id, a.extraFiles(size, project), size, collectLinks(size)),
  };
}
