import { plans } from '../src/plans.js';

export const COPYRIGHT =
  'Scripture quotations are from the ESV® Bible, © 2001 by Crossway. Used by permission.';

export function normalizeRef(ref) {
  return String(ref).trim().replace(/\s+/g, ' ').replace(/\s*[-–]\s*/g, '-');
}

const allowed = new Set(
  plans.flatMap((p) => p.days.flatMap((d) => d.readings.map((r) => normalizeRef(r.ref)))),
);

export function isAllowedRef(ref) {
  if (typeof ref !== 'string' || ref.length > 100) return false;
  return allowed.has(normalizeRef(ref));
}

export function buildEsvUrl(ref) {
  const p = new URLSearchParams({
    q: ref,
    'include-passage-references': 'false',
    'include-footnotes': 'false',
    'include-audio-link': 'false',
    'include-short-copyright': 'false',
    'include-headings': 'true',
    'include-verse-numbers': 'true',
  });
  return `https://api.esv.org/v3/passage/html/?${p}`;
}
