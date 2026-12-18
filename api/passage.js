import {
  DEFAULT_TRANSLATION, TRANSLATIONS, buildPassageUrl, isAllowedRef, isDailyVerse, isFromInRange,
  nextVerseId, normalizeRef, toRanges,
} from '../lib/bible.js';

const UNAVAILABLE = 'The Bible service is unavailable. Try again shortly.';
const VERSE_CAP = 200; // API.Bible returns at most this many verses per request, silently.
const lastOf = (id) => id.split('-').pop();

// Fetches one range (or the rest of it, starting at `from`). Returns { html, next, copyright },
// or { html: '', next: null, copyright: '' } when a continuation has nothing left.
async function getPart(range, bibleId, key, from) {
  const id = from ? `${from}-${range.end}` : range.id;
  const res = await fetch(buildPassageUrl(bibleId, id), { headers: { 'api-key': key } });
  if (!res.ok) {
    if (from && (res.status === 400 || res.status === 404)) return { html: '', next: null, copyright: '' };
    throw new Error(`upstream ${res.status}`);
  }
  const { data } = await res.json();
  const returnedStart = data.id.split('-')[0];
  if (from && !isFromInRange(returnedStart, range)) return { html: '', next: null, copyright: '' };
  const endIsChapter = /^[1-3A-Z]{3}\.\d+$/.test(range.end);
  const truncated = data.verseCount >= VERSE_CAP && (endIsChapter || lastOf(data.id) !== range.end);
  return {
    html: data.content ?? '',
    next: truncated ? nextVerseId(lastOf(data.id)) : null,
    copyright: data.copyright ?? '',
  };
}

export default async function handler(req, res) {
  const query = req.query || {};
  const { q, part, from } = query;
  const t = query.t ?? DEFAULT_TRANSLATION;
  const translation = typeof t === 'string' ? TRANSLATIONS[t] : undefined;
  const bad = () => res.status(400).json({ error: 'Unknown passage' });

  const onlyKnownParams = Object.keys(query).every((k) => ['q', 't', 'part', 'from'].includes(k));
  if (!onlyKnownParams || !translation || !isAllowedRef(q) || q !== normalizeRef(q)) return bad();

  const ranges = toRanges(q);
  const continuing = part !== undefined || from !== undefined;
  let index = null;
  if (continuing) {
    if (typeof part !== 'string' || !/^(0|[1-9]\d*)$/.test(part) || typeof from !== 'string') return bad();
    index = Number(part);
    if (index >= ranges.length || !isFromInRange(from, ranges[index])) return bad();
  }

  const key = process.env.API_BIBLE_KEY;
  if (!key) return res.status(500).json({ error: 'Server is not configured' });

  try {
    const wanted = continuing ? [[ranges[index], from]] : ranges.map((r) => [r, undefined]);
    const parts = [];
    let copyright = '';
    for (const [range, start] of wanted) {
      const got = await getPart(range, translation.bibleId, key, start);
      copyright = copyright || got.copyright;
      parts.push({ ref: range.ref, html: got.html, next: got.next });
    }
    // A verse of the day is asked for by every visitor, so the CDN keeps it for the whole day.
    res.setHeader('Cache-Control', `public, s-maxage=${isDailyVerse(q) ? 86400 : 3600}, stale-while-revalidate=600`);
    return res.status(200).json({ ref: q, translation: t, copyright, parts });
  } catch {
    return res.status(503).json({ error: UNAVAILABLE });
  }
}
