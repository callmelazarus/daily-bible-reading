import { toRanges, isAllowedRef } from '../lib/bible.js';
import { describe, it, expect } from 'vitest';
import { plans, getPlan, getReadings } from '../src/plans.js';

const plan = plans[0];
describe('getReadings', () => {
  it('returns 4 readings with refs for every day of a leap year', () => {
    for (let i = 0; i < 366; i++) {
      const r = getReadings(plan, new Date(2024, 0, 1 + i));
      expect(r).toHaveLength(4);
      r.forEach((x) => expect(x.ref).toBeTruthy());
    }
  });
  it('Jan 1 starts with Genesis 1:1-2:25', () => {
    expect(getReadings(plan, new Date(2025, 0, 1))[0].ref).toBe('Genesis 1:1-2:25');
  });
  it('Dec 31 ends with Proverbs 31:25-31', () => {
    expect(getReadings(plan, new Date(2025, 11, 31))[3].ref).toBe('Proverbs 31:25-31');
  });
});

describe('plan registry', () => {
  it('registers all three plans with their ids', () => {
    expect(plans.map((p) => p.id)).toEqual(['one-year-bible', 'chronological-bible-in-a-year', 'mcheyne']);
    expect(getPlan('chronological-bible-in-a-year')).toBe(plans[1]);
    expect(getPlan('nope')).toBeUndefined();
  });
  it('every date of a leap year has 1-4 readings in every plan', () => {
    for (const p of plans) for (let i = 0; i < 366; i++) {
      const n = getReadings(p, new Date(2024, 0, 1 + i)).length;
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(4);
    }
  });
});

describe("M'Cheyne plan", () => {
  const at = (month, day) => getReadings(getPlan('mcheyne'), new Date(2027, month - 1, day)).map((r) => r.ref);

  it('has four readings on every one of 365 days', () => {
    const plan = getPlan('mcheyne');
    expect(plan.days).toHaveLength(365);
    expect(plan.days.every((d) => d.readings.length === 4)).toBe(true);
  });

  it('matches the printed calendar on sample days', () => {
    expect(at(1, 1)).toEqual(['Genesis 1', 'Matthew 1', 'Ezra 1', 'Acts 1']);
    expect(at(8, 8)).toEqual(['Ruth 1', 'Acts 26', 'Jeremiah 36, 45', 'Psalm 9']);
    expect(at(12, 18)).toEqual(['2 Chronicles 21', 'Revelation 9', 'Zechariah 5', 'John 8']);
  });

  it('reads 2 Corinthians 5 on March 6, correcting the misprinted 1', () => {
    expect(at(3, 6)[3]).toBe('2 Corinthians 5');
  });

  it('every reading can be requested', () => {
    for (const d of getPlan('mcheyne').days) for (const r of d.readings) {
      expect(() => toRanges(r.ref), r.ref).not.toThrow();
      expect(isAllowedRef(r.ref), r.ref).toBe(true);
    }
  });
});
