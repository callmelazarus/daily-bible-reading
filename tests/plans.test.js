import { describe, it, expect } from 'vitest';
import { plans, getReadings } from '../src/plans.js';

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
