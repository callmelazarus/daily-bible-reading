import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import handler from '../api/passage.js';

function run(query) {
  const res = { headers: {}, statusCode: 0, body: null };
  res.status = (c) => ((res.statusCode = c), res);
  res.json = (b) => ((res.body = b), res);
  res.setHeader = (k, v) => (res.headers[k] = v);
  return Promise.resolve(handler({ query }, res)).then(() => res);
}

beforeEach(() => { process.env.API_BIBLE_KEY = 'test-key'; vi.stubGlobal('fetch', vi.fn()); });
afterEach(() => { vi.unstubAllGlobals(); delete process.env.API_BIBLE_KEY; });

describe('/api/passage', () => {
  it('400 for missing q, no ESV call', async () => {
    const res = await run({});
    expect(res.statusCode).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('400 for an unlisted ref, no ESV call', async () => {
    const res = await run({ q: 'Revelation 99:1' });
    expect(res.statusCode).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('400 for extra query params or a non-canonical q, no ESV call', async () => {
    expect((await run({ q: 'Psalm 23:1-6', x: '1' })).statusCode).toBe(400);
    expect((await run({ q: 'Psalm  23:1-6' })).statusCode).toBe(400);
    expect((await run({ q: 'Genesis 50:1 - Exodus 2:10' })).statusCode).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('accepts the canonical cross-book ref', async () => {
    fetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({ data: { content: '<p>x</p>', copyright: 'c' } }) });
    expect((await run({ q: 'Genesis 50:1-Exodus 2:10' })).statusCode).toBe(200);
  });
  it('uses the NLT bible when t=nlt', async () => {
    fetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({ data: { content: '<p>x</p>', copyright: 'c' } }) });
    const res = await run({ q: 'Psalm 23:1-6', t: 'nlt' });
    expect(res.body.translation).toBe('nlt');
    expect(fetch.mock.calls[0][0]).toContain('/bibles/d6e14a625393b4da-01/');
  });
  it('400 for an unknown translation (including esv), no call', async () => {
    expect((await run({ q: 'Psalm 23:1-6', t: 'esv' })).statusCode).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('500 when the key is unset, no ESV call', async () => {
    delete process.env.API_BIBLE_KEY;
    const res = await run({ q: 'Psalm 23:1-6' });
    expect(res.statusCode).toBe(500);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('503 when ESV returns 429', async () => {
    fetch.mockResolvedValue({ ok: false, status: 429 });
    expect((await run({ q: 'Psalm 23:1-6' })).statusCode).toBe(503);
  });
  it('503 when fetch rejects', async () => {
    fetch.mockRejectedValue(new Error('net'));
    expect((await run({ q: 'Psalm 23:1-6' })).statusCode).toBe(503);
  });
  it('200 with html, notice, cache header and token auth', async () => {
    fetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({ data: { content: '<p>hi</p>', copyright: 'NIV copyright' } }) });
    const res = await run({ q: 'Psalm 23:1-6' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ ref: 'Psalm 23:1-6', translation: 'niv', html: '<p>hi</p>', copyright: 'NIV copyright' });
    expect(res.headers['Cache-Control']).toBe('public, s-maxage=3600, stale-while-revalidate=600');
    expect(fetch.mock.calls[0][1].headers['api-key']).toBe('test-key');
    expect(fetch.mock.calls[0][0]).toContain('/bibles/78a9f6124f344018-01/passages/PSA.23.1-PSA.23.6');
  });
});
