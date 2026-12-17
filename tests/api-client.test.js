import { describe, it, expect, vi } from 'vitest';
import { fetchPassage } from '../src/api.js';

describe('fetchPassage', () => {
  it('requests the canonical (normalized) reference', async () => {
    const f = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
    vi.stubGlobal('fetch', f);
    await fetchPassage('Genesis 50:1 - Exodus 2:10', 'nlt');
    expect(f.mock.calls[0][0]).toBe('/api/passage?q=Genesis%2050%3A1-Exodus%202%3A10&t=nlt');
    vi.unstubAllGlobals();
  });
});
