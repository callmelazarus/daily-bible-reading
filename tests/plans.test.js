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
  it('registers both plans with their ids', () => {
    expect(plans.map((p) => p.id)).toEqual(['one-year-bible', 'chronological-bible-in-a-year']);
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
