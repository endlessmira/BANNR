import { describe, expect, it } from 'vitest';
import { ADAPTERS } from '@/export/adapters/registry';
import { createProject } from './factories';
import { sizeLanding, withSizeLanding } from './landing';

describe('click-through URL per size', () => {
  const p = { ...createProject('t', { platform: 'cm360' }), landingUrl: 'https://all.example.com/' };
  const s = p.sizes[0]!;
  it('uses the project URL unless the size has its own', () => {
    expect(withSizeLanding(p, s)).toBe(p);
    expect(sizeLanding(p, { ...s, landingUrl: '  ' })).toBe('https://all.example.com/');
    expect(withSizeLanding(p, { ...s, landingUrl: 'https://one.example.com/' }).landingUrl).toBe('https://one.example.com/');
  });
  it('reaches the platform code', () => {
    const own = { ...s, landingUrl: 'https://one.example.com/' };
    expect(ADAPTERS.cm360.injectHead(own, withSizeLanding(p, own))).toContain('one.example.com');
  });
});
