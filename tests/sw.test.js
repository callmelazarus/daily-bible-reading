import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const sw = readFileSync('public/sw.js', 'utf8');
describe('service worker', () => {
  it('returns early for /api/ requests so passage text is never cached', () => {
    expect(sw).toMatch(/startsWith\(['"]\/api\/['"]\)/);
    const guard = sw.indexOf("startsWith('/api/')");
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(sw.indexOf('respondWith'));
  });
  it('only handles GET', () => {
    expect(sw).toContain("method !== 'GET'");
  });
});
