import type { PlatformAdapter, ValidationResult, ZipManifest } from '@/export/adapters/types';
import { collectLinks, tagName } from '@/export/links';
import type { Size } from '@/model/types';

/** Checks for numbered click tags: valid URLs, present in the code, and platform notes. */
export function linkChecks(size: Size, adapter: PlatformAdapter, manifest: ZipManifest): ValidationResult[] {
  const links = collectLinks(size);
  if (links.length === 0) return [];
  const html = manifest.entries.find((e) => e.path === 'index.html')?.text ?? '';
  const out: ValidationResult[] = [];
  for (const l of links) {
    const name = tagName(adapter.id, l.n);
    let u: URL | null = null;
    try { u = new URL(l.url); } catch { u = null; }
    if (!u || (u.protocol !== 'https:' && u.protocol !== 'http:')) {
      out.push({ ruleId: 'link-url', level: 'error', message: `${l.label} (${name}): enter a full URL, starting with https://` });
    } else if (u.protocol === 'http:') {
      out.push({ ruleId: 'link-url', level: 'warning', message: `${l.label} (${name}) uses http://. Most platforms expect https://.` });
    }
    if (!html.includes(name)) {
      out.push({ ruleId: 'link-declared', level: 'error', message: `${name} for ${l.label} is missing from the banner code` });
    }
  }
  out.push({
    ruleId: 'link-tags', level: 'pass',
    message: `Extra click tags: ${links.map((l) => `${tagName(adapter.id, l.n)} → ${l.label}`).join(', ')}`,
    ...(adapter.id === 'flashtalking' ? { detail: 'In Flashtalking, clickTag n is click tag n + 1 (click tag 1 is the main URL).' } : {}),
  });
  if (adapter.id === 'dv360') {
    out.push({
      ruleId: 'link-dv360', level: 'warning',
      message: 'Direct DV360 uploads may use only the main clickTag: extra click tags can be ignored there.',
      detail: 'If every item needs its own URL, traffic the banner through CM360.',
    });
  }
  return out;
}
