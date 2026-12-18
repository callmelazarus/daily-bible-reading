import oneYear from '../plans/one-year-bible.json' with { type: 'json' };
import chronological from '../plans/chronological-bible-in-a-year.json' with { type: 'json' };
import { planKey } from './dates.js';

export const plans = [oneYear, chronological];

export const getPlan = (id) => plans.find((p) => p.id === id);

export function getReadings(plan, date) {
  const { month, day } = planKey(date);
  const entry = plan.days.find((d) => d.month === month && d.day === day);
  return entry.readings;
}
