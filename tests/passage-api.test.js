import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import handler from '../api/passage.js';

function run(query) {
  const res = { headers: {}, statusCode: 0, body: null };
  res.status = (c) => ((res.statusCode = c), res);
  res.json = (b) => ((res.body = b), res);
  res.setHeader = (k, v) => (res.headers[k] = v);
  return Promise.resolve(handler({ query }, res)).then(() => res);
}
const up = (id, verseCount, content = '<p>x</p>', copyright = 'NIV copyright') => ({
  ok: true, status: 200, json: async () => ({ data: { id, content, verseCount, copyright } }),
});
const fail = (status) => ({ ok: false, status, json: async () => ({}) });
const urlOf = (i) => fetch.mock.calls[i][0];

const LIST = 'Psalm 43-45, 49, 84-85, 87';
beforeEach(() => { process.env.API_BIBLE_KEY = 'test-key'; vi.stubGlobal('fetch', vi.fn()); });
afterEach(() => { vi.unstubAllGlobals(); delete process.env.API_BIBLE_KEY; });

describe('/api/passage: loading a reading', () => {
  it('returns one part for a complete single-range reading', async () => {
    fetch.mockResolvedValue(up('PSA.23.1-PSA.23.6', 6, '<p>hi</p>'));
    const res = await run({ q: 'Psalm 23:1-6' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      ref: 'Psalm 23:1-6', translation: 'niv', copyright: 'NIV copyright',
      parts: [{ ref: 'Psalm 23:1-6', html: '<p>hi</p>', next: null }],
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(urlOf(0)).toContain('/bibles/78a9f6124f344018-01/passages/PSA.23.1-PSA.23.6');
    expect(fetch.mock.calls[0][1].headers['api-key']).toBe('test-key');
    expect(res.headers['Cache-Control']).toBe('public, s-maxage=3600, stale-while-revalidate=600');
  });

  it('uses the NLT bible when t=nlt', async () => {
    fetch.mockResolvedValue(up('PSA.23.1-PSA.23.6', 6));
    const res = await run({ q: 'Psalm 23:1-6', t: 'nlt' });
    expect(res.body.translation).toBe('nlt');
    expect(urlOf(0)).toContain('/bibles/d6e14a625393b4da-01/');
  });

  it('fetches each range of a list reading in order and returns one part each', async () => {
    fetch.mockImplementation(async (url) => up('X', 10, `<p>${url.match(/passages\/([^?]+)/)[1]}</p>`));
    const res = await run({ q: LIST });
    expect(fetch).toHaveBeenCalledTimes(4);
    expect(res.body.parts.map((p) => p.ref)).toEqual(['Psalm 43-45', 'Psalm 49', 'Psalm 84-85', 'Psalm 87']);
    expect(res.body.parts.map((p) => p.html)).toEqual([
      '<p>PSA.43-PSA.45</p>', '<p>PSA.49</p>', '<p>PSA.84-PSA.85</p>', '<p>PSA.87</p>',
    ]);
  });
});

describe('/api/passage: truncation', () => {
  it('sets next when a verse-level range comes back short at the cap', async () => {
    fetch.mockResolvedValue(up('GEN.1.1-GEN.1.31', 200));
    const res = await run({ q: 'Genesis 1:1-2:25' });
    expect(res.body.parts[0].next).toBe('GEN.1.32');
  });
  it('sets next for a chapter-level range at the cap, not below it', async () => {
    fetch.mockResolvedValueOnce(up('GEN.1.1-GEN.2.30', 200));
    expect((await run({ q: 'Genesis 1-3' })).body.parts[0].next).toBe('GEN.2.31');
    fetch.mockResolvedValueOnce(up('GEN.1.1-GEN.3.24', 80));
    expect((await run({ q: 'Genesis 1-3' })).body.parts[0].next).toBeNull();
  });
  it('treats exactly 200 verses that reach the requested end as complete', async () => {
    fetch.mockResolvedValue(up('GEN.1.1-GEN.2.25', 200));
    expect((await run({ q: 'Genesis 1:1-2:25' })).body.parts[0].next).toBeNull();
  });
  it('marks only the truncated part of a list', async () => {
    fetch
      .mockResolvedValueOnce(up('PSA.43.1-PSA.44.20', 200))
      .mockResolvedValue(up('PSA.49.1-PSA.49.20', 20));
    const res = await run({ q: LIST });
    expect(res.body.parts.map((p) => p.next)).toEqual(['PSA.44.21', null, null, null]);
  });
});

describe('/api/passage: continuing', () => {
  it('requests from the given verse to the end of that range only', async () => {
    fetch.mockResolvedValue(up('GEN.1.20-GEN.2.25', 60, '<p>more</p>'));
    const res = await run({ q: 'Genesis 1:1-2:25', part: '0', from: 'GEN.1.20' });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(urlOf(0)).toContain('/passages/GEN.1.20-GEN.2.25');
    expect(res.body.parts).toEqual([{ ref: 'Genesis 1:1-2:25', html: '<p>more</p>', next: null }]);
  });
  it('targets the right range of a list and ends at a chapter id', async () => {
    fetch.mockResolvedValue(up('PSA.84.5-PSA.85.13', 30));
    await run({ q: LIST, part: '2', from: 'PSA.84.5' });
    expect(urlOf(0)).toContain('/passages/PSA.84.5-PSA.85');
  });
  it('can be truncated again and gives a new next', async () => {
    fetch.mockResolvedValue(up('GEN.1.20-GEN.2.5', 200));
    const res = await run({ q: 'Genesis 1:1-2:25', part: '0', from: 'GEN.1.20' });
    expect(res.body.parts[0].next).toBe('GEN.2.6');
  });
  it('accepts a start past a chapter end when the API moves on to the next chapter', async () => {
    fetch.mockResolvedValue(up('GEN.2.1-GEN.2.25', 25, '<p>ch2</p>'));
    const res = await run({ q: 'Genesis 1:1-2:25', part: '0', from: 'GEN.1.32' });
    expect(res.body.parts[0]).toEqual({ ref: 'Genesis 1:1-2:25', html: '<p>ch2</p>', next: null });
  });
  it('treats a 404 or 400 on a continuation as complete', async () => {
    for (const s of [404, 400]) {
      fetch.mockResolvedValueOnce(fail(s));
      const res = await run({ q: 'Genesis 1-3', part: '0', from: 'GEN.3.90' });
      expect(res.statusCode).toBe(200);
      expect(res.body.parts).toEqual([{ ref: 'Genesis 1-3', html: '', next: null }]);
    }
  });
  it('treats a result that starts after the reading ends as complete', async () => {
    fetch.mockResolvedValue(up('GEN.4.1-GEN.4.26', 26, '<p>wrong</p>'));
    const res = await run({ q: 'Genesis 1-3', part: '0', from: 'GEN.3.90' });
    expect(res.body.parts).toEqual([{ ref: 'Genesis 1-3', html: '', next: null }]);
  });
  it('still reports real upstream failures on a continuation', async () => {
    fetch.mockResolvedValue(fail(429));
    expect((await run({ q: 'Genesis 1-3', part: '0', from: 'GEN.2.5' })).statusCode).toBe(503);
  });
});

describe('/api/passage: rejected requests make no upstream call', () => {
  it.each([
    ['missing q', {}],
    ['unlisted ref', { q: 'Revelation 99:1' }],
    ['extra param', { q: 'Psalm 23:1-6', x: '1' }],
    ['non-canonical q', { q: 'Psalm  23:1-6' }],
    ['spaced dash q', { q: 'Genesis 50:1 - Exodus 2:10' }],
    ['unknown translation', { q: 'Psalm 23:1-6', t: 'esv' }],
    ['part without from', { q: 'Psalm 23:1-6', part: '0' }],
    ['from without part', { q: 'Psalm 23:1-6', from: 'PSA.23.3' }],
    ['non-integer part', { q: 'Psalm 23:1-6', part: 'abc', from: 'PSA.23.3' }],
    ['part out of range', { q: 'Psalm 23:1-6', part: '5', from: 'PSA.23.3' }],
    ['from outside the range', { q: 'Psalm 23:1-6', part: '0', from: 'PSA.23.9' }],
    ['from in another book', { q: 'Psalm 23:1-6', part: '0', from: 'GEN.1.1' }],
    ['malformed from', { q: 'Psalm 23:1-6', part: '0', from: 'PSA.23' }],
    ['leading-zero part', { q: 'Psalm 23:1-6', part: '00', from: 'PSA.23.3' }],
    ['leading-zero from verse', { q: 'Psalm 23:1-6', part: '0', from: 'PSA.23.03' }],
    ['leading-zero from chapter', { q: 'Psalm 23:1-6', part: '0', from: 'PSA.023.3' }],
    ['absurd verse on a chapter-level end', { q: 'Psalm 20', part: '0', from: 'PSA.20.99999' }],
    ['array part', { q: 'Psalm 23:1-6', part: ['0', '1'], from: 'PSA.23.3' }],
  ])('400 for %s', async (_name, query) => {
    expect((await run(query)).statusCode).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('500 when the key is unset', async () => {
    delete process.env.API_BIBLE_KEY;
    expect((await run({ q: 'Psalm 23:1-6' })).statusCode).toBe(500);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('/api/passage: upstream failures', () => {
  it('503 on a non-ok response', async () => {
    fetch.mockResolvedValue(fail(429));
    expect((await run({ q: 'Psalm 23:1-6' })).statusCode).toBe(503);
  });
  it('503 when fetch rejects', async () => {
    fetch.mockRejectedValue(new Error('net'));
    expect((await run({ q: 'Psalm 23:1-6' })).statusCode).toBe(503);
  });
  it('503 for a whole list when a later part fails', async () => {
    fetch.mockResolvedValueOnce(up('PSA.43.1-PSA.45.17', 40)).mockResolvedValueOnce(fail(500));
    expect((await run({ q: LIST })).statusCode).toBe(503);
  });
});
