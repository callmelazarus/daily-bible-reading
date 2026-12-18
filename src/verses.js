import list from '../verses/daily-verses.json' with { type: 'json' };

export const verses = list.verses;

// The same verse for everyone on a given date; a list shorter than the year repeats.
export function verseFor(date, from = verses) {
  const dayNumber = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  return from[dayNumber % from.length];
}
