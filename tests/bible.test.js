import { describe, it, expect } from 'vitest';
import { plans } from '../src/plans.js';
import {
  TRANSLATIONS, DEFAULT_TRANSLATION, normalizeRef, isAllowedRef, toPassageId, buildPassageUrl,
} from '../lib/bible.js';

describe('translations', () => {
  it('offers NIV (default) and NLT only, with their API.Bible ids', () => {
    expect(Object.keys(TRANSLATIONS)).toEqual(['niv', 'nlt']);
    expect(DEFAULT_TRANSLATION).toBe('niv');
    expect(TRANSLATIONS.niv.bibleId).toBe('78a9f6124f344018-01');
    expect(TRANSLATIONS.nlt.bibleId).toBe('d6e14a625393b4da-01');
  });
});

describe('toPassageId', () => {
  it.each([
    ['Genesis 1:1-2:25', 'GEN.1.1-GEN.2.25'],
    ['Matthew 4:12-25', 'MAT.4.12-MAT.4.25'],
    ['Psalm 23:1-6', 'PSA.23.1-PSA.23.6'],
    ['Proverbs 10:5', 'PRO.10.5'],
    ['Genesis 50:1-Exodus 2:10', 'GEN.50.1-EXO.2.10'],
    ['Numbers 36:1-Deut 1:46', 'NUM.36.1-DEU.1.46'],
    ['1 Corinthians 13:1-13', '1CO.13.1-1CO.13.13'],
    ['Song of Solomon 1:1-2:7', 'SNG.1.1-SNG.2.7'],
  ])('%s -> %s', (ref, id) => expect(toPassageId(ref)).toBe(id));

  it('throws for an unknown book', () => {
    expect(() => toPassageId('Hezekiah 1:1-2')).toThrow();
  });

  it('converts every reading in every plan to a well-formed passage id', () => {
    const re = /^[1-3A-Z]{3}\.\d+\.\d+(-[1-3A-Z]{3}\.\d+\.\d+)?$/;
    for (const p of plans) for (const d of p.days) for (const r of d.readings) {
      expect(toPassageId(r.ref), r.ref).toMatch(re);
    }
  });
});

describe('helpers', () => {
  it('normalizes spaces around the dash', () => {
    expect(normalizeRef('Genesis 50:1 - Exodus 2:10')).toBe('Genesis 50:1-Exodus 2:10');
    expect(normalizeRef('  Psalm   23:1-6 ')).toBe('Psalm 23:1-6');
  });
  it('allows plan refs, rejects unlisted and oversized', () => {
    expect(isAllowedRef('Genesis 1:1-2:25')).toBe(true);
    expect(isAllowedRef('Genesis 50:1 - Exodus 2:10')).toBe(true);
    expect(isAllowedRef('Revelation 99:1')).toBe(false);
    expect(isAllowedRef('a'.repeat(500))).toBe(false);
    expect(isAllowedRef(undefined)).toBe(false);
  });
  it('builds the passage url with options', () => {
    const u = buildPassageUrl('78a9f6124f344018-01', 'GEN.1.1-GEN.2.25');
    expect(u).toContain('https://rest.api.bible/v1/bibles/78a9f6124f344018-01/passages/GEN.1.1-GEN.2.25');
    expect(u).toContain('content-type=html');
    expect(u).toContain('include-notes=false');
  });
});
