import { COPYRIGHT, buildEsvUrl, isAllowedRef, normalizeRef } from '../lib/esv.js';

export default async function handler(req, res) {
  const q = req.query?.q;
  const onlyQ = Object.keys(req.query || {}).every((k) => k === 'q');
  if (!onlyQ || !isAllowedRef(q) || q !== normalizeRef(q)) return res.status(400).json({ error: 'Unknown passage' });
  const key = process.env.ESV_API_KEY;
  if (!key) return res.status(500).json({ error: 'Server is not configured' });

  const ref = normalizeRef(q);
  try {
    const r = await fetch(buildEsvUrl(ref), { headers: { Authorization: `Token ${key}` } });
    if (!r.ok) return res.status(503).json({ error: 'The ESV service is unavailable. Try again shortly.' });
    const data = await r.json();
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=600');
    return res.status(200).json({ ref, html: data.passages?.[0] ?? '', copyright: COPYRIGHT });
  } catch {
    return res.status(503).json({ error: 'The ESV service is unavailable. Try again shortly.' });
  }
}
