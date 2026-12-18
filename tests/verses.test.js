import { describe, it, expect, vi, afterEach } from 'vitest';
import { verses, verseFor } from '../src/verses.js';
import { isAllowedRef, toRanges } from '../lib/bible.js';
import handler from '../api/passage.js';

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('daily verses', () => {
  it('includes Romans 5:1', () => {
    expect(verses).toContain('Romans 5:1');
  });

  it('every entry is a reference the app can request (catches typos in the list)', () => {
    for (const ref of verses) {
      expect(() => toRanges(ref), ref).not.toThrow();
      expect(isAllowedRef(ref), ref).toBe(true);
    }
  });

  it('picks one verse per date, moving through the list and repeating', () => {
    const list = ['a', 'b', 'c'];
    const at = (d) => verseFor(new Date(2026, 0, d), list);
    expect(at(1)).toBe(verseFor(new Date(2026, 0, 1, 23, 59), list));
    expect(new Set([at(1), at(2), at(3)]).size).toBe(3);
    expect(at(4)).toBe(at(1));
  });

  it('lets the CDN keep a daily verse for a whole day', async () => {
    vi.stubEnv('API_BIBLE_KEY', 'test-key');
    vi.stubGlobal('fetch', async () => ({
      ok: true,
      json: async () => ({ data: { id: 'ROM.5.1', content: '<p>v</p>', verseCount: 1, copyright: 'c' } }),
    }));
    const headers = {};
    const res = { setHeader: (k, v) => { headers[k] = v; }, status() { return this; }, json() { return this; } };
    await handler({ query: { q: 'Romans 5:1', t: 'niv' } }, res);
    expect(headers['Cache-Control']).toBe('public, s-maxage=86400, stale-while-revalidate=600');
  });
});
