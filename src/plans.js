import oneYear from '../plans/one-year-bible.json' with { type: 'json' };
import { planKey } from './dates.js';

export const plans = [oneYear];

export function getReadings(plan, date) {
  const { month, day } = planKey(date);
  const entry = plan.days.find((d) => d.month === month && d.day === day);
  return entry.readings;
}
