// One-off check: does the ESV API return every plan passage in full?
// Usage: ESV_API_KEY=... node scripts/check-passage-lengths.js [--dry] [--sample]
//   --dry    only parse references (no network)
//   --sample print one raw response first, to confirm the verse-id format
import { fileURLToPath } from 'node:url';
import { plans } from '../src/plans.js';
import { buildEsvUrl, normalizeRef } from '../lib/esv.js';

export function finalVerse(ref) {
  const r = normalizeRef(ref);
  const tail = r.slice(r.lastIndexOf('-') + 1);
  let m = /(\d+):(\d+)$/.exec(tail);
  if (m) return { chapter: +m[1], verse: +m[2] };
  m = /^(\d+)$/.exec(tail);
  const start = /(\d+):\d+/.exec(r);
  if (m && start) return { chapter: +start[1], verse: +m[1] };
  return null;
}

const pad3 = (n) => String(n).padStart(3, '0');

async function main() {
  const dry = process.argv.includes('--dry');
  const refs = plans[0].days.flatMap((d) => d.readings.filter((r) => /Testament/.test(r.label)).map((r) => r.ref));
  const bad = refs.filter((r) => !finalVerse(r));
  console.log(`${refs.length} refs; unparseable: ${bad.length}`, bad);
  if (dry) return;
  const key = process.env.ESV_API_KEY;
  if (!key) { console.error('Set ESV_API_KEY'); process.exit(1); }

  const missing = [];
  let longest = { ref: '', len: 0 };
  for (const [i, ref] of refs.entries()) {
    const res = await fetch(buildEsvUrl(normalizeRef(ref)), { headers: { Authorization: `Token ${key}` } });
    if (!res.ok) { console.error(`HTTP ${res.status} for ${ref}`); process.exit(1); }
    const html = (await res.json()).passages?.[0] ?? '';
    if (i === 0 && process.argv.includes('--sample')) console.log(html.slice(0, 600));
    const { chapter, verse } = finalVerse(ref);
    if (!new RegExp(`id="v\\d{2}${pad3(chapter)}${pad3(verse)}`).test(html)) missing.push(ref);
    if (html.length > longest.len) longest = { ref, len: html.length };
    await new Promise((r) => setTimeout(r, 1000));
  }
  console.log('Longest:', longest);
  console.log(missing.length ? `INCOMPLETE (${missing.length}):` : 'All passages complete.', missing);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
