import { describe, expect, it } from 'vitest';
import { checkLanding } from './landing';

describe('checkLanding', () => {
  it('is optional when empty', () => { expect(checkLanding('  ').tone).toBe('info'); });
  it('rejects text that is not a full URL', () => {
    expect(checkLanding('example')).toEqual({ tone: 'error', message: '× Enter a full URL, e.g. https://example.com.' });
    expect(checkLanding('ftp://example.com').tone).toBe('error');
  });
  it('warns for http and passes https', () => {
    expect(checkLanding('http://example.com').tone).toBe('warn');
    expect(checkLanding('https://shop.example.com/').tone).toBe('pass');
  });
});
