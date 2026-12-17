import { describe, it, expect } from 'vitest';
import { planKey, shiftDay, toIso, fromIso } from '../src/dates.js';

describe('dates', () => {
  it('maps Feb 29 to Feb 28', () => {
    expect(planKey(new Date(2024, 1, 29))).toEqual({ month: 2, day: 28 });
  });
  it('keeps Dec 31', () => {
    expect(planKey(new Date(2025, 11, 31))).toEqual({ month: 12, day: 31 });
  });
  it('shifts across a year boundary', () => {
    const d = shiftDay(new Date(2025, 11, 31), 1);
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 0, 1]);
  });
  it('fromIso returns null for empty or invalid input', () => {
    expect(fromIso('')).toBeNull();
    expect(fromIso('nope')).toBeNull();
  });
  it('fromIso parses a local date and toIso round-trips', () => {
    const d = fromIso('2026-03-05');
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 2, 5]);
    expect(toIso(d)).toBe('2026-03-05');
  });
});
