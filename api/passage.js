import {
  DEFAULT_TRANSLATION, TRANSLATIONS, buildPassageUrl, isAllowedRef, normalizeRef, toPassageId,
} from '../lib/bible.js';

const UNAVAILABLE = 'The Bible service is unavailable. Try again shortly.';

export default async function handler(req, res) {
  const query = req.query || {};
  const q = query.q;
  const t = query.t ?? DEFAULT_TRANSLATION;
  const onlyKnownParams = Object.keys(query).every((k) => k === 'q' || k === 't');
  const translation = typeof t === 'string' ? TRANSLATIONS[t] : undefined;
  if (!onlyKnownParams || !translation || !isAllowedRef(q) || q !== normalizeRef(q)) {
    return res.status(400).json({ error: 'Unknown passage' });
  }
  const key = process.env.API_BIBLE_KEY;
  if (!key) return res.status(500).json({ error: 'Server is not configured' });

  try {
    const r = await fetch(buildPassageUrl(translation.bibleId, toPassageId(q)), { headers: { 'api-key': key } });
    if (!r.ok) return res.status(503).json({ error: UNAVAILABLE });
    const { data } = await r.json();
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=600');
    return res.status(200).json({ ref: q, translation: t, html: data?.content ?? '', copyright: data?.copyright ?? '' });
  } catch {
    return res.status(503).json({ error: UNAVAILABLE });
  }
}
