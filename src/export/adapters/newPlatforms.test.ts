import { describe, expect, it } from 'vitest';
import { createProject } from '@/model/factories';
import { ADAPTERS } from './registry';

describe('Default and Flashtalking adapters', () => {
  const p = { ...createProject('t', { platform: 'default' }), landingUrl: 'https://example.com/' };
  const size = p.sizes[0]!;

  it('Default reads clickTag from the URL (any casing), then globals, then the landing URL', () => {
    const head = ADAPTERS.default.injectHead(size, p);
    expect(head).toContain("k.toLowerCase() === 'clicktag'");
    expect(head).toContain('window.clickTag || window.clickTAG || ');
    expect(head).toContain('example.com');
    expect(ADAPTERS.default.injectClickScript(p)).not.toContain('example.com');
  });

  it('Flashtalking loads the API and writes manifest.js with the size and one clickTag', () => {
    expect(ADAPTERS.flashtalking.injectHead(size, p)).toContain('cdn.flashtalking.com');
    expect(ADAPTERS.flashtalking.injectHead(size, p)).toContain('<meta name="ad.size"');
    const m = String(ADAPTERS.flashtalking.extraFiles(size, p)['manifest.js']);
    expect(m).toContain('FT.manifest(');
    expect(m).toContain(`"width": ${Math.round(size.width)}`);
    expect(m).toContain('"clickTagCount": 1');
    expect(ADAPTERS.flashtalking.constraints.allowedExternalHosts).toContain('cdn.flashtalking.com');
    expect(ADAPTERS.flashtalking.injectClickScript(p)).not.toContain('example.com');
  });
});
