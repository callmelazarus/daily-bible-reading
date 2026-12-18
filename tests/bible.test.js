import { describe, it, expect } from 'vitest';
import { plans } from '../src/plans.js';
import {
  TRANSLATIONS, DEFAULT_TRANSLATION, normalizeRef, isAllowedRef, toRanges, isFromInRange, nextVerseId, buildPassageUrl,
} from '../lib/bible.js';

describe('translations', () => {
  it('offers NIV (default) and NLT only, with their API.Bible ids', () => {
    expect(Object.keys(TRANSLATIONS)).toEqual(['niv', 'nlt']);
    expect(DEFAULT_TRANSLATION).toBe('niv');
    expect(TRANSLATIONS.niv.bibleId).toBe('78a9f6124f344018-01');
    expect(TRANSLATIONS.nlt.bibleId).toBe('d6e14a625393b4da-01');
  });
});

describe('toRanges', () => {
  const one = (ref, id, end, shown = ref) => [ref, [{ ref: shown, id, end }]];
  it.each([
    one('Genesis 1:1-2:25', 'GEN.1.1-GEN.2.25', 'GEN.2.25'),
    one('Genesis 1-3', 'GEN.1-GEN.3', 'GEN.3'),
    one('Psalm 20', 'PSA.20', 'PSA.20'),
    one('Proverbs 10:5', 'PRO.10.5', 'PRO.10.5'),
    one('Psalm 119:89-176', 'PSA.119.89-PSA.119.176', 'PSA.119.176'),
    one('Numbers 36:1-Deut 1:46', 'NUM.36.1-DEU.1.46', 'DEU.1.46'),
    one('Genesis 50:1 - Exodus 2:10', 'GEN.50.1-EXO.2.10', 'EXO.2.10', 'Genesis 50:1-Exodus 2:10'),
    one('Song of Solomon 1-8', 'SNG.1-SNG.8', 'SNG.8'),
    one('1 Corinthians 13:1-13', '1CO.13.1-1CO.13.13', '1CO.13.13'),
    one('Obadiah', 'OBA.1', 'OBA.1'),
    one('Jude', 'JUD.1', 'JUD.1'),
    one('2 John', '2JN.1', '2JN.1'),
    one('3 John', '3JN.1', '3JN.1'),
    one('Philemon', 'PHM.1', 'PHM.1'),
  ])('%s', (ref, ranges) => expect(toRanges(ref)).toEqual(ranges));

  it('splits a list into one range per part, sharing the book', () => {
    expect(toRanges('Psalm 43-45, 49, 84-85, 87')).toEqual([
      { ref: 'Psalm 43-45', id: 'PSA.43-PSA.45', end: 'PSA.45' },
      { ref: 'Psalm 49', id: 'PSA.49', end: 'PSA.49' },
      { ref: 'Psalm 84-85', id: 'PSA.84-PSA.85', end: 'PSA.85' },
      { ref: 'Psalm 87', id: 'PSA.87', end: 'PSA.87' },
    ]);
  });

  it('throws for an unknown book', () => {
    expect(() => toRanges('Hezekiah 1-2')).toThrow();
  });

  it('converts every reading in every plan to 1-6 well-formed ranges', () => {
    const re = /^[1-3A-Z]{3}\.\d+(\.\d+)?(-[1-3A-Z]{3}\.\d+(\.\d+)?)?$/;
    for (const p of plans) for (const d of p.days) for (const r of d.readings) {
      const ranges = toRanges(r.ref);
      expect(ranges.length, r.ref).toBeGreaterThanOrEqual(1);
      expect(ranges.length, r.ref).toBeLessThanOrEqual(6);
      for (const x of ranges) expect(x.id, r.ref).toMatch(re);
    }
  });
});

describe('isFromInRange', () => {
  const verse = { ref: 'x', id: 'GEN.1.1-GEN.8.22', end: 'GEN.8.22' };
  it('accepts verses inside a verse-level range', () => {
    expect(isFromInRange('GEN.8.17', verse)).toBe(true);
    expect(isFromInRange('GEN.1.1', verse)).toBe(true);
    expect(isFromInRange('GEN.8.22', verse)).toBe(true);
  });
  it('rejects verses outside it, other books and junk', () => {
    expect(isFromInRange('GEN.8.23', verse)).toBe(false);
    expect(isFromInRange('GEN.9.1', verse)).toBe(false);
    expect(isFromInRange('EXO.1.1', verse)).toBe(false);
    expect(isFromInRange('nonsense', verse)).toBe(false);
    expect(isFromInRange('GEN.8', verse)).toBe(false);
  });
  it('handles chapter-level ends', () => {
    const ch = { ref: 'x', id: 'GEN.1-GEN.3', end: 'GEN.3' };
    expect(isFromInRange('GEN.2.40', ch)).toBe(true);
    expect(isFromInRange('GEN.3.176', ch)).toBe(true);
    expect(isFromInRange('GEN.4.1', ch)).toBe(false);
  });
  it('caps the verse at 200 and rejects leading zeros so one verse has one spelling', () => {
    const ch = { ref: 'x', id: 'PSA.20', end: 'PSA.20' };
    expect(isFromInRange('PSA.20.176', ch)).toBe(true);
    expect(isFromInRange('PSA.20.201', ch)).toBe(false);
    expect(isFromInRange('PSA.20.99999', ch)).toBe(false);
    expect(isFromInRange('PSA.20.05', ch)).toBe(false);
    expect(isFromInRange('PSA.020.5', ch)).toBe(false);
    expect(isFromInRange('PSA.20.0', ch)).toBe(false);
  });
  it('handles cross-book ranges', () => {
    const x = { ref: 'x', id: 'GEN.50.1-EXO.2.10', end: 'EXO.2.10' };
    expect(isFromInRange('EXO.1.5', x)).toBe(true);
    expect(isFromInRange('EXO.2.11', x)).toBe(false);
  });
});

describe('nextVerseId', () => {
  it('adds one to the verse', () => expect(nextVerseId('GEN.8.16')).toBe('GEN.8.17'));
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
