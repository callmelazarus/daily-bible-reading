import { describe, it, expect } from 'vitest';
import { normalizeRef, isAllowedRef, buildEsvUrl } from '../lib/esv.js';

describe('esv helpers', () => {
  it('removes spaces around a range dash', () => {
    expect(normalizeRef('Genesis 50:1 - Exodus 2:10')).toBe('Genesis 50:1-Exodus 2:10');
  });
  it('collapses whitespace', () => {
    expect(normalizeRef('  Psalm   23:1-6 ')).toBe('Psalm 23:1-6');
  });
  it('allows plan references, including the cross-book one', () => {
    expect(isAllowedRef('Genesis 1:1-2:25')).toBe(true);
    expect(isAllowedRef('Genesis 50:1 - Exodus 2:10')).toBe(true);
  });
  it('rejects unlisted and oversized references', () => {
    expect(isAllowedRef('Revelation 99:1')).toBe(false);
    expect(isAllowedRef('a'.repeat(500))).toBe(false);
    expect(isAllowedRef(undefined)).toBe(false);
  });
  it('builds a url with options and an encoded query', () => {
    const u = buildEsvUrl('Genesis 1:1-2:25');
    expect(u).toContain('https://api.esv.org/v3/passage/html/');
    expect(u).toContain('include-footnotes=false');
    expect(u).toContain('q=Genesis+1%3A1-2%3A25');
  });
});
