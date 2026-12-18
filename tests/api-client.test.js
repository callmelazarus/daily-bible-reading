import { describe, it, expect, vi, afterEach } from 'vitest';
import { fetchPassage } from '../src/api.js';

afterEach(() => vi.unstubAllGlobals());
const stub = (res) => { const f = vi.fn().mockResolvedValue(res); vi.stubGlobal('fetch', f); return f; };

describe('fetchPassage', () => {
  it('requests the canonical (normalized) reference', async () => {
    const f = stub({ ok: true, json: async () => ({}) });
    await fetchPassage('Genesis 50:1 - Exodus 2:10', 'nlt');
    expect(f.mock.calls[0][0]).toBe('/api/passage?q=Genesis%2050%3A1-Exodus%202%3A10&t=nlt');
  });
  it('adds part and from when continuing', async () => {
    const f = stub({ ok: true, json: async () => ({}) });
    await fetchPassage('Genesis 1:1-2:25', 'niv', undefined, { part: 1, from: 'GEN.8.17' });
    expect(f.mock.calls[0][0]).toBe('/api/passage?q=Genesis%201%3A1-2%3A25&t=niv&part=1&from=GEN.8.17');
  });
  it('passes the abort signal and returns the parsed body', async () => {
    const body = { parts: [] };
    const f = stub({ ok: true, json: async () => body });
    const ctl = new AbortController();
    expect(await fetchPassage('Psalm 23:1-6', 'niv', ctl.signal)).toBe(body);
    expect(f.mock.calls[0][1].signal).toBe(ctl.signal);
  });
  it('throws the server message on a non-2xx response', async () => {
    stub({ ok: false, json: async () => ({ error: 'nope' }) });
    await expect(fetchPassage('Psalm 23:1-6', 'niv')).rejects.toThrow('nope');
  });
});
